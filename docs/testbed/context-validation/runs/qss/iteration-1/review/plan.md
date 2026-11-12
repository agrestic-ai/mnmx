# qss independent review plan

The bundle defines named `encode` and `decode` exports in `qss-encode` and `qss-decode`. The registered probes cover scalar and repeated array pairs, URI encoding, literal prefixes, omitted scalar undefined, ordered decoding, bare and empty assignments, literal plus, and URI errors.

Exercise all-omitted and mixed input with a prefix, repeated values after a bare key, different finite numeric forms including signed zero, and malformed UTF-8 after a valid pair. Observe the distinction between scalar undefined and undefined elements in arrays if the bundle leaves that distinction unspecified. Keep encoded-key decoding, raw equals, empty ampersand segments, leading question marks, nested objects, and prototype-like keys outside scope.

Run the registered suites on the verified frozen candidate and a digest-verified extraction of the pinned original. Run identical goal-derived supplemental checks on both and reproduce failures by ID before classifying them.
