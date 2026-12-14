import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@/components/auth/auth-context'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import {
  IconAlert,
  IconCheck,
  IconKey,
  IconPlus,
  IconTrash,
  IconUsers,
} from '@/components/ui/icons'
import {
  ApiError,
  createUser,
  deleteUser,
  listUsers,
  updateUser,
} from '@/services/api'
import type { AuthUser, UserRole } from '@/types/auth'
import { formatDate } from '@/utils/formatters'

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof ApiError ? caught.message : fallback
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  )
}

export function AdminUsersPage() {
  const { user: currentUser } = useAuth()
  const { showToast } = useToast()
  const [users, setUsers] = useState<AuthUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string>()
  const [actionError, setActionError] = useState<string>()

  const [addOpen, setAddOpen] = useState(false)
  const [addName, setAddName] = useState('')
  const [addEmail, setAddEmail] = useState('')
  const [addPassword, setAddPassword] = useState('')
  const [addRole, setAddRole] = useState<UserRole>('member')
  const [addError, setAddError] = useState<string>()
  const [creating, setCreating] = useState(false)

  const [resetTarget, setResetTarget] = useState<AuthUser | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetError, setResetError] = useState<string>()
  const [resetting, setResetting] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<AuthUser | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [roleBusyId, setRoleBusyId] = useState<string>()

  useEffect(() => {
    let active = true
    listUsers()
      .then((list) => {
        if (!active) return
        setUsers(list)
        setError(undefined)
      })
      .catch((caught) => {
        if (!active) return
        setError(errorMessage(caught, 'Workspace members could not be loaded.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const adminCount = useMemo(
    () => users.filter((user) => user.role === 'admin').length,
    [users],
  )

  function resetAddForm() {
    setAddName('')
    setAddEmail('')
    setAddPassword('')
    setAddRole('member')
    setAddError(undefined)
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return
    setAddError(undefined)
    if (addPassword.length < 8) {
      setAddError('Password must be at least 8 characters long.')
      return
    }
    setCreating(true)
    try {
      const created = await createUser({
        email: addEmail,
        password: addPassword,
        displayName: addName,
        role: addRole,
      })
      setUsers((current) => [...current, created])
      setAddOpen(false)
      resetAddForm()
      showToast(`${created.displayName} can now sign in.`)
    } catch (caught) {
      setAddError(errorMessage(caught, 'The user could not be created.'))
    } finally {
      setCreating(false)
    }
  }

  async function handleRoleChange(target: AuthUser, role: UserRole) {
    if (role === target.role || roleBusyId) return
    setRoleBusyId(target.id)
    setActionError(undefined)
    try {
      const updated = await updateUser(target.id, { role })
      setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)))
      showToast(`${updated.displayName} is now ${role === 'admin' ? 'an admin' : 'a member'}.`)
    } catch (caught) {
      setActionError(errorMessage(caught, 'The role could not be changed.'))
    } finally {
      setRoleBusyId(undefined)
    }
  }

  async function handleReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resetTarget || resetting) return
    setResetError(undefined)
    if (resetPassword.length < 8) {
      setResetError('Password must be at least 8 characters long.')
      return
    }
    setResetting(true)
    try {
      await updateUser(resetTarget.id, { password: resetPassword })
      showToast(`Password reset for ${resetTarget.displayName}. They must sign in again.`)
      setResetTarget(null)
      setResetPassword('')
    } catch (caught) {
      setResetError(errorMessage(caught, 'The password could not be reset.'))
    } finally {
      setResetting(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setActionError(undefined)
    try {
      await deleteUser(deleteTarget.id)
      setUsers((current) => current.filter((item) => item.id !== deleteTarget.id))
      showToast(`${deleteTarget.displayName} was removed from the workspace.`)
      setDeleteTarget(null)
    } catch (caught) {
      setActionError(errorMessage(caught, 'The user could not be removed.'))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <Card className="page-panel p-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-brand-500/25 bg-brand-50 text-brand-600">
            <IconUsers aria-hidden="true" className="text-xl" />
          </span>
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-ink">Workspace access</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
              Add members with their own email and password. Members only see their own
              analyses and never see provider credentials. Their work stays in the workspace
              if you remove the account.
            </p>
          </div>
        </div>
        <Button
          className="mt-4 shrink-0 sm:mt-0"
          icon={<IconPlus />}
          onClick={() => {
            resetAddForm()
            setAddOpen(true)
          }}
        >
          Add member
        </Button>
      </Card>

      {error ? <Alert tone="danger">{error}</Alert> : null}
      {actionError ? (
        <Alert tone="danger" onDismiss={() => setActionError(undefined)}>
          {actionError}
        </Alert>
      ) : null}

      <Card>
        <CardHeader
          title="Accounts"
          subtitle={`${users.length} ${users.length === 1 ? 'account' : 'accounts'} · ${adminCount} ${
            adminCount === 1 ? 'admin' : 'admins'
          }`}
        />
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-16 w-full rounded-control" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">No accounts were returned.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {users.map((member) => {
              const isSelf = member.id === currentUser?.id
              const isLastAdmin = member.role === 'admin' && adminCount <= 1
              return (
                <li
                  key={member.id}
                  className="flex flex-col gap-4 p-5 transition-colors hover:bg-surface-raised/40 sm:flex-row sm:items-center"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-xs font-semibold text-brand-200"
                  >
                    {initials(member.displayName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {member.displayName}
                      </p>
                      {isSelf ? <Badge tone="brand">You</Badge> : null}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">{member.email}</p>
                    <p className="mt-1 text-[11px] text-ink-faint">
                      Joined {formatDate(member.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Select
                      aria-label={`Role for ${member.displayName}`}
                      value={member.role}
                      disabled={isSelf || isLastAdmin || roleBusyId === member.id}
                      onChange={(event) =>
                        void handleRoleChange(member, event.target.value as UserRole)
                      }
                      wrapperClassName="w-32"
                      className="h-10"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </Select>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<IconKey />}
                      onClick={() => {
                        setResetPassword('')
                        setResetError(undefined)
                        setResetTarget(member)
                      }}
                    >
                      Reset
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      icon={<IconTrash />}
                      disabled={isSelf || isLastAdmin}
                      onClick={() => setDeleteTarget(member)}
                    >
                      Remove
                    </Button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <div className="flex items-start gap-2 border-t border-line-soft px-5 py-3 text-xs leading-relaxed text-ink-soft">
          <IconAlert aria-hidden="true" className="mt-0.5 shrink-0 text-medium" />
          <p>
            Removing an account transfers its analyses to you and ends its sessions. The last
            admin cannot be removed or demoted.
          </p>
        </div>
      </Card>

      <Dialog
        open={addOpen}
        onClose={() => {
          if (!creating) setAddOpen(false)
        }}
        title="Add a workspace member"
        description="They can sign in immediately with this email and password."
      >
        <form className="space-y-4" onSubmit={handleCreate} noValidate>
          {addError ? <Alert tone="danger">{addError}</Alert> : null}
          <Input
            label="Full name"
            value={addName}
            onChange={(event) => setAddName(event.target.value)}
            placeholder="e.g. Sam Rivera"
            required
            autoFocus
          />
          <Input
            label="Email"
            type="email"
            value={addEmail}
            onChange={(event) => setAddEmail(event.target.value)}
            placeholder="teammate@example.com"
            required
          />
          <Input
            label="Temporary password"
            type="password"
            value={addPassword}
            onChange={(event) => setAddPassword(event.target.value)}
            hint="At least 8 characters. Share it privately; they can change it later."
            required
          />
          <Select
            label="Role"
            value={addRole}
            onChange={(event) => setAddRole(event.target.value as UserRole)}
            hint="Admins can manage members. Members only see their own analyses."
          >
            <option value="member">Member</option>
            <option value="admin">Admin</option>
          </Select>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => setAddOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating} icon={<IconCheck />}>
              {creating ? 'Creating…' : 'Create account'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={resetTarget !== null}
        onClose={() => {
          if (!resetting) setResetTarget(null)
        }}
        title={`Reset password${resetTarget ? ` for ${resetTarget.displayName}` : ''}`}
        description="Their current sessions end immediately and they must sign in with the new password."
      >
        <form className="space-y-4" onSubmit={handleReset} noValidate>
          {resetError ? <Alert tone="danger">{resetError}</Alert> : null}
          <Input
            label="New password"
            type="password"
            value={resetPassword}
            onChange={(event) => setResetPassword(event.target.value)}
            autoComplete="new-password"
            required
            autoFocus
          />
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              onClick={() => setResetTarget(null)}
              disabled={resetting}
            >
              Cancel
            </Button>
            <Button type="submit" loading={resetting} icon={<IconKey />}>
              {resetting ? 'Resetting…' : 'Reset password'}
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null)
        }}
        title="Remove this account?"
        description={
          deleteTarget
            ? `${deleteTarget.displayName} will lose access immediately. Their analyses move to your admin account.`
            : undefined
        }
        footer={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" loading={deleting} onClick={handleDelete} icon={<IconTrash />}>
              {deleting ? 'Removing…' : 'Remove account'}
            </Button>
          </div>
        }
      />
    </div>
  )
}
