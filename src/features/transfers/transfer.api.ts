import axios from 'axios';
import type { Transfer, TransferData, TransferPayment, TransferService } from './transfer.types';

// HTTP details live here; the screen and amount rules do not build requests.
export function createTransferApi(api: string, sessionId: string, service: TransferService) {
  const path = `${api}/api/app-sessions/${encodeURIComponent(sessionId)}/${service === 'ELECTRICITY' ? 'electricity' : 'transfers'}`;
  return {
    path,
    async load(signal: AbortSignal) {
      return (await axios.get<TransferData>(path, { signal })).data;
    },
    async create(payment: TransferPayment & { id: string }) {
      return (await axios.post<Transfer>(path, payment)).data;
    },
    async cancel(id: string, reason: string) {
      return (await axios.post<Transfer>(`${path}/${id}/cancel`, { reason })).data;
    },
  };
}
