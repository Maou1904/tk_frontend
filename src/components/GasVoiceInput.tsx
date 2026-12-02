import VoiceOrderInput from './VoiceOrderInput';
import type { GasVoiceDraft } from '../gasVoice';

const validateDraft = (draft: GasVoiceDraft) => Boolean(draft && Array.isArray(draft.items) && Array.isArray(draft.errors) && Array.isArray(draft.notes));
interface Props {
  api: string;
  active?: boolean;
  onApply: (text: string, draft?: GasVoiceDraft) => { ok: boolean; message: string };
  onBusyChange: (busy: boolean) => void;
}
export default function GasVoiceInput(props: Props) {
  return <VoiceOrderInput {...props} endpoint="/api/gas/voice" label="พูดรับออร์เดอร์แก๊ส"
    example="ปตท. ถังใหญ่ 2 ถัง ถังเล็ก 1 ถัง ส่งที่หลังวัด" applyLabel="กรอกฟอร์ม" validateDraft={validateDraft} />;
}
