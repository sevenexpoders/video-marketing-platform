import { PROJECT_NAME_MAX_LENGTH } from '@vmp/shared';
import { Field } from '@/components/auth/form-parts';

/**
 * The name input of the create and rename dialogs. The browser's own checks
 * (required, maxLength) only help; the Server Action and the API decide.
 */
export function ProjectNameField({
  id,
  defaultValue,
  error,
}: {
  id: string;
  defaultValue?: string | undefined;
  error?: string | undefined;
}) {
  return (
    <Field
      id={id}
      name="name"
      label="Project name"
      hint={`Up to ${PROJECT_NAME_MAX_LENGTH} characters. You can change it later.`}
      error={error}
      defaultValue={defaultValue}
      required
      maxLength={PROJECT_NAME_MAX_LENGTH}
      autoComplete="off"
      dir="auto"
      autoFocus
      placeholder="e.g. Spring sale reel"
    />
  );
}
