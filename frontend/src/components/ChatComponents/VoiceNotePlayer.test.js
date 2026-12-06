import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import VoiceNotePlayer from './VoiceNotePlayer';

const originalFetch = global.fetch;
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

afterEach(() => {
  if (originalFetch === undefined) delete global.fetch;
  else global.fetch = originalFetch;
  if (originalCreateObjectURL === undefined) delete URL.createObjectURL;
  else URL.createObjectURL = originalCreateObjectURL;
  if (originalRevokeObjectURL === undefined) delete URL.revokeObjectURL;
  else URL.revokeObjectURL = originalRevokeObjectURL;
});

test('fetches voice audio only when the user asks to play it', async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    blob: async () => new Blob(['voice'], { type: 'audio/webm' })
  });
  URL.createObjectURL = jest.fn(() => 'blob:voice-note');
  URL.revokeObjectURL = jest.fn();

  const { unmount } = render(<VoiceNotePlayer audioId="voice-id" />);

  expect(global.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Load voice note' }));

  expect(await screen.findByLabelText('Voice note')).toHaveAttribute('src', 'blob:voice-note');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/v1/message/audio/voice-id'),
    expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer null' }) })
  );

  unmount();
  await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:voice-note'));
});
