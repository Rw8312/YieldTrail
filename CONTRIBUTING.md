# Contributing

Use invented records only. Replace identifiers, station names, time ranges, paths and failure labels. Never attach customer logs, screenshots, product codes, credentials or private links.

## Reproducing a discrepancy

1. Reduce the case to a header and a few synthetic attempts.
2. Specify the unit and station grouping and the counts you expect by hand.
3. Include the observed counts, version, input format and browser or Node version.
4. Explain how the discrepancy changes a decision.

## Changing the code

Start with a regression test under tests/. Run node build.js and node --test from the root, and commit the updated standalone page with its sources. Keep the core independent of the DOM. Avoid network dependencies, telemetry and raw HTML rendering of user input.

For a first contribution, a useful change is a missing alias with a synthetic example and a test for ambiguous headers. Discuss changes to denominators before implementation.

## Release checklist

- Check sample counts against the README, validate CLI exit codes and inspect warnings.
- Test the downloaded page offline on desktop and mobile. Try file import, spreadsheet paste, station filter, empty results and CSV export.
- Confirm there are no production logs, identifiers or environment files in the change.
- Document changes to metric definitions and input compatibility. Tag a release after the checks pass.
