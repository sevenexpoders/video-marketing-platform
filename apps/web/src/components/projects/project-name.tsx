/**
 * A project name as its owner typed it, in any script. Isolated, with its
 * direction taken from its own first strong character, so a right-to-left
 * name cannot reorder the text around it.
 */
export function ProjectName({ name, className }: { name: string; className?: string }) {
  return (
    <bdi dir="auto" className={className}>
      {name}
    </bdi>
  );
}
