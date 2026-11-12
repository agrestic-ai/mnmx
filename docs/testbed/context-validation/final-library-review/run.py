import argparse
import hashlib
import json
import subprocess
import tarfile
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
VALIDATION = HERE.parent
TESTBED = VALIDATION.parent
PROJECTS = (
    'clsx', 'dequal', 'dlv', 'dset', 'flattie', 'klona', 'mitt', 'mri',
    'obj-str', 'p-limit', 'p-map', 'p-retry', 'p-timeout', 'qss', 'quick-lru',
    'regexparam', 'rosetta', 'templite', 'tinydate', 'yocto-queue',
)
REBUILT = {'dlv', 'dset', 'flattie', 'klona', 'p-retry', 'p-timeout', 'tinydate'}


def read(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def manifest(directory):
    return {
        path.relative_to(directory).as_posix(): digest(path)
        for path in directory.rglob('*') if path.is_file()
    }


def verified_archive(path, expected, target, files=None):
    if digest(path) != expected:
        raise ValueError(f'Archive digest mismatch: {path}')
    target = target.resolve()
    with tarfile.open(path) as archive:
        members = []
        for member in archive.getmembers():
            destination = (target / member.name).resolve()
            if not destination.is_relative_to(target) or not (member.isdir() or member.isfile()):
                raise ValueError(f'Unexpected archive member: {member.name}')
            if not Path(member.name).name.startswith('._'):
                members.append(member)
        archive.extractall(target, members=members)
    if files is not None and manifest(target) != files:
        raise ValueError(f'Archive contents do not match manifest: {path}')


def run_cases(command):
    result = subprocess.run(command, capture_output=True, text=True, timeout=15)
    return {
        'command': command,
        'exitCode': result.returncode,
        'stderr': result.stderr,
        'cases': json.loads(result.stdout) if result.returncode == 0 else [],
        **({'stdout': result.stdout} if result.returncode != 0 else {}),
    }


def read_case_index(suite):
    config = read(suite / 'suite-config.json')
    suite_root = Path(config['suiteRoot'])
    return {
        row['id']: read(suite / Path(row['cases']).relative_to(suite_root))
        for row in config['suites']
    }


def rows_by_suite(project, run, suite, baseline):
    goals = read(run / 'bundle' / 'goals.json')
    requirements = {
        f"{goal['id']}#{entry}": {}
        for goal in goals for entry in goal.get('acceptance', {})
    }
    suites = read_case_index(suite)
    unrelated = []
    for kind, cases in suites.items():
        for case in cases:
            key = f"{case['goalId']}#{case['entryId']}"
            if key in requirements:
                requirements[key].setdefault(kind, []).append(case['id'])
            else:
                unrelated.append((kind, case['id'], key))
    baseline_counts = {
        kind: {
            'passed': sum(row['status'] == 'pass' for row in cases),
            'count': len(cases),
            'nonpassing': [row['id'] for row in cases if row['status'] != 'pass'],
        }
        for kind, raw in baseline.items()
        for cases in [raw['results'] if isinstance(raw, dict) else raw]
    }
    return {
        'project': project,
        'iteration': run.name,
        'baseline': baseline_counts,
        'requirements': requirements,
        'unmappedCases': unrelated,
    }


def audit(project):
    iteration = 3 if project == 'p-retry' else 2 if project in REBUILT else 1
    run = VALIDATION / 'runs' / project / f'iteration-{iteration}'
    suite_version = 'suites-v3' if project == 'tinydate' else 'suites-v2'
    suite = VALIDATION / suite_version / project
    input_manifest = read(run / 'input-manifest.json')
    if manifest(run / 'bundle') != input_manifest:
        raise ValueError(f'Bundle manifest mismatch: {run}')
    baseline = read(suite / 'baseline-results.json')
    output = rows_by_suite(project, run, suite, baseline.get('original', baseline.get('suites')))
    output['suiteVersion'] = suite_version
    output['bundleManifest'] = input_manifest
    original_sha = baseline.get('snapshotSha256', baseline.get('originalArchiveSha256'))
    original = TESTBED / 'oss-20' / 'projects' / project / 'evaluator' / 'original-snapshot.tar.gz'
    if digest(original) != original_sha:
        raise ValueError(f'Original archive digest mismatch: {project}')
    output['originalArchiveSha256'] = original_sha
    artifact = read(run / 'artifact.json')
    output['candidateArchiveSha256'] = artifact['sha256']
    archive = run / 'reconstruction.tar.gz'
    if digest(archive) != artifact['sha256'] or manifest(run / 'frozen') != artifact['files']:
        raise ValueError(f'Candidate artifact mismatch: {project}')
    if project not in REBUILT:
        return output

    with tempfile.TemporaryDirectory(prefix=f'library-audit-{project}-') as temp:
        candidate_dir = Path(temp) / 'candidate'
        original_dir = Path(temp) / 'original'
        candidate_dir.mkdir()
        original_dir.mkdir()
        verified_archive(archive, artifact['sha256'], candidate_dir, artifact['files'])
        verified_archive(original, original_sha, original_dir)
        if project == 'p-retry':
            dependency = original_dir / 'node_modules' / 'is-network-error'
            dependency.mkdir(parents=True)
            verified_archive(
                original.with_name('is-network-error-1.3.2.tar.gz'),
                baseline['dependencies']['is-network-error'],
                dependency,
            )
        output['supplementalCandidate'] = run_cases([
            'node', str(suite / 'supplemental-probes.mjs'), str(candidate_dir),
        ])
        if output['supplementalCandidate']['exitCode'] != 0:
            raise RuntimeError(output['supplementalCandidate'])
        output['extra'] = {}
        for mode, directory in [('candidate', candidate_dir), ('original', original_dir)]:
            probe_command = [
                'node', '--unhandled-rejections=strict', str(HERE / 'probes.mjs'),
                project, str(directory), mode,
            ]
            result = run_cases(probe_command)
            output['extra'][mode] = result
            if result['exitCode'] != 0:
                raise RuntimeError(result)
            output['extra'][f'{mode}Recheck'] = {
                row['id']: run_cases([*probe_command, row['id']])
                for row in result['cases'] if row['status'] != 'pass'
            }
    return output


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('projects', nargs='*')
    args = parser.parse_args()
    unknown = set(args.projects) - set(PROJECTS)
    if unknown:
        parser.error(f'Unknown projects: {sorted(unknown)}')
    result = {
        'node': subprocess.check_output(['node', '--version'], text=True).strip(),
        'projects': [audit(project) for project in (args.projects or PROJECTS)],
    }
    print(json.dumps(result, indent=2))


if __name__ == '__main__':
    main()
