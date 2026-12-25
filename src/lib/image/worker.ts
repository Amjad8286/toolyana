/// Module worker entry.
import { serve } from '@/lib/files/worker';
import { handleRequest } from './handler';

serve(handleRequest);
