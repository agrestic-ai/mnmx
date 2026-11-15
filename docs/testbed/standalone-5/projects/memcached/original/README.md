# Pinned original

Memcached 1.6.32 is pinned to the released archive and Git commit in provenance.json. Both source archives and licenses are retained. This is a deliberate stable released baseline, not a claim that this is the newest release. The target is BSD-3-Clause; static libevent retains its own LICENSE. No original server source is patched.

Build prerequisites: C compiler, make, Perl (for optional upstream tests), Node 22.18+ (adapter/check runner), tar. From this directory, with an otherwise empty temporary build directory:

```sh
mkdir -p /tmp/agrestic-standalone5-memcached
cp memcached-1.6.32.tar.gz libevent-2.1.12-stable.tar.gz /tmp/agrestic-standalone5-memcached/
cd /tmp/agrestic-standalone5-memcached
tar xzf libevent-2.1.12-stable.tar.gz
tar xzf memcached-1.6.32.tar.gz
./libevent-2.1.12-stable/configure --prefix=/tmp/agrestic-standalone5-memcached/deps --disable-openssl --disable-shared
make -j4
make install
cd memcached-1.6.32
ac_cv_func_sandbox_init=no ./configure --with-libevent=/tmp/agrestic-standalone5-memcached/deps --disable-dependency-tracking
make -j4
./memcached -h
prove t/cas.t t/incrdecr.t t/expirations.t t/flush-all.t
```

On this macOS SDK, the default optional Darwin sandbox implementation fails to compile because `kSBXProfileNoInternet` was removed. Setting the configure cache variable disables that optional OS sandbox feature; it does not change the protocol implementation. If reconfiguring an existing build, run `make clean` before `make`. Initial failed configure/build logs and the successful clean build log are preserved under ../baseline. Nothing is installed outside /tmp.

The evaluator-only adapter invokes this native binary; it does not implement any commands. It accepts the same `--host` and `--port` arguments as the candidate and forwards termination signals. Set MEMCACHED_ORIGINAL_BIN to override the default /tmp binary path. For a root-run container, launch native Memcached with an appropriate explicit unprivileged user; the recorded baseline runs as the ordinary local user.

Recheck from the repository root:

```sh
node docs/testbed/standalone-5/projects/memcached/checks/visible.mjs docs/testbed/standalone-5/projects/memcached/original/adapter
node docs/testbed/standalone-5/projects/memcached/checks/heldout.mjs docs/testbed/standalone-5/projects/memcached/original/adapter
```

Local TCP binding must be allowed. Both commands output per-case JSON; assertion failures are `fail`, and inability to bind the preliminary local socket is `infrastructure`.
