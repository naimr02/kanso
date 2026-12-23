// Shows the active workspace and switches to another

import { Settings2 } from 'lucide-react'
import { Menu } from '@/components/ui/Menu'
import { computeAvatarInitials } from '@/db/repositories/profiles'
import { saveActiveProfileId, useActiveProfile } from '@/hooks/useActiveProfile'

const dot = (color?: string) => (
  <span aria-hidden className="size-2.5 rounded-full shrink-0" style={{ backgroundColor: color ?? '#38bdf8' }} />
)

export function WorkspaceMenu({ onManage }: { onManage: () => void }) {
  const { profiles, activeProfile, activeProfileId } = useActiveProfile()

  return (
    <Menu
      label={`Workspace: ${activeProfile.name}`}
      className="relative inline-flex items-center justify-center shrink-0 size-8 pointer-coarse:size-11 rounded-lg border border-control text-[11px] font-bold hover:bg-raised"
      groups={[
        {
          label: 'Workspaces',
          items: profiles.map((profile) => ({
            id: profile.id,
            label: profile.name,
            icon: dot(profile.color),
            isChecked: profile.id === activeProfileId,
            onSelect: () => saveActiveProfileId(profile.id),
          })),
        },
        {
          items: [
            {
              id: 'manage',
              label: 'Manage workspaces…',
              icon: <Settings2 size={14} aria-hidden className="text-muted" />,
              onSelect: onManage,
            },
          ],
        },
      ]}
    >
      <span aria-hidden>{activeProfile.avatarInitials ?? computeAvatarInitials(activeProfile.name)}</span>
      <span
        aria-hidden
        className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-canvas"
        style={{ backgroundColor: activeProfile.color ?? '#38bdf8' }}
      />
    </Menu>
  )
}
