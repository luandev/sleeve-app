export function designatedOutcome(results) {
  const assertions = results.every(result => result.assertions === 'passed') ? 'passed' : 'failed';
  const recording = results.every(result => !result.recording || result.recording === 'ready' || result.recording === 'skipped')
    ? (results.some(result => result.recording === 'ready') ? 'ready' : 'skipped')
    : 'failed';
  return {assertions, recording, exitCode: assertions === 'passed' ? 0 : 1};
}
