/// Module worker entry.
import { serve } from '@/lib/files/worker';
import { handlePdfRequest } from './handler';

serve(handlePdfRequest);
