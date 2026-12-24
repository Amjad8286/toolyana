'use client';

import { ImageWorkspace } from '@/components/image-workspace/ImageWorkspace';
import type { ToolDefinition } from '@/components/image-workspace/tool';
import { EditOptions } from './EditOptions';
import {
  DEFAULT_EDIT_SETTINGS,
  actionLabel,
  buildEditJob,
  busyLabel,
  missingEdit,
  type EditSettings,
} from './logic';

const editor: ToolDefinition<EditSettings> = {
  id: 'photo-editor',
  defaults: DEFAULT_EDIT_SETTINGS,
  actionLabel,
  busyLabel,
  doneVerb: 'edited',
  zipName: 'edited-images',
  // Every slider value is in range: they only come from the sliders.
  validate: () => null,
  missing: missingEdit,
  buildJob: (_item, settings) => buildEditJob(settings),
  Options: EditOptions,
  studio: true,
};

export default function PhotoEditor() {
  return <ImageWorkspace tool={editor} />;
}
