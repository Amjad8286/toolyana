/// Module worker entry. Each worker handles one request at a time (the pool sees to it).
import { handleRequest } from './handler';
import type { RequestMessage, ResponseMessage } from './protocol';

interface WorkerScope {
  postMessage(message: ResponseMessage): void;
  onmessage: ((event: MessageEvent<RequestMessage>) => void) | null;
}

const scope = self as unknown as WorkerScope;

scope.onmessage = (event) => {
  const { id, request } = event.data;
  void handleRequest(request, (progress) => scope.postMessage({ id, progress })).then((result) =>
    scope.postMessage({ id, result }),
  );
};
