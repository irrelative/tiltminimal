import type { ReplayRecorder } from '../playtest/recorder';

export function bindReplayExport(
  exportReplay: HTMLButtonElement,
  exportIssue: HTMLButtonElement,
  tableId: string,
  recorderForSession: () => ReplayRecorder | undefined,
) {
  for (const [button, issue] of [
    [exportReplay, false],
    [exportIssue, true],
  ] as const) {
    button.addEventListener('click', async () => {
      const recorder = recorderForSession();
      if (!recorder) return;
      let revision = import.meta.env.VITE_ENGINE_REVISION ?? 'development';
      if (import.meta.env.DEV) {
        try {
          revision = (
            await (
              await fetch(`${import.meta.env.BASE_URL}__playtest-revision`)
            ).json()
          ).revision;
        } catch {
          /* Build revision remains available offline. */
        }
      }
      const artifact = recorder.export(tableId, revision, issue);
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(artifact)], { type: 'application/json' }),
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = `${tableId}-${issue ? 'issue' : 'recent'}-replay.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
}
