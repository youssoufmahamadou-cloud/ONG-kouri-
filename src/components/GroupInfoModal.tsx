import {
  ShieldCheck,
  ShieldOff,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  addGroupMembers,
  removeGroupMember,
  renameGroup,
  setGroupMemberAdmin,
} from '../lib/teamService';
import { ConversationDoc, UtilisateurProfile } from '../types';

interface Props {
  conversation: ConversationDoc;
  currentUserId: string;
  currentUserProfile: UtilisateurProfile;
  directory: UtilisateurProfile[];
  onClose: () => void;
}

export function GroupInfoModal({
  conversation,
  currentUserId,
  currentUserProfile,
  directory,
  onClose,
}: Props) {
  const [titleDraft, setTitleDraft] = useState(conversation.title);
  const [selectedToAdd, setSelectedToAdd] = useState<string[]>([]);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    setTitleDraft(conversation.title);
  }, [conversation.title]);

  const effectiveAdminIds = useMemo(
    () =>
      Array.from(
        new Set([conversation.createdBy, ...(conversation.groupAdminIds || [])])
      ),
    [conversation.createdBy, conversation.groupAdminIds]
  );

  const isCreator = conversation.createdBy === currentUserId;
  const isGroupAdmin = isCreator || effectiveAdminIds.includes(currentUserId);

  const userMap = useMemo(() => {
    const map = new Map<string, UtilisateurProfile>();
    for (const u of directory) map.set(u.uid, u);
    map.set(currentUserProfile.uid, currentUserProfile);
    return map;
  }, [directory, currentUserProfile]);

  const availableToAdd = useMemo(
    () =>
      directory.filter(
        (u) =>
          u.status === 'valide' && !conversation.participantIds.includes(u.uid)
      ),
    [directory, conversation.participantIds]
  );

  const orderedParticipantIds = useMemo(() => {
    const ids = [...conversation.participantIds];
    ids.sort((a, b) => {
      if (a === conversation.createdBy) return -1;
      if (b === conversation.createdBy) return 1;
      const aAdmin = effectiveAdminIds.includes(a);
      const bAdmin = effectiveAdminIds.includes(b);
      if (aAdmin && !bAdmin) return -1;
      if (!aAdmin && bAdmin) return 1;
      const aName = userMap.get(a)?.displayName || '';
      const bName = userMap.get(b)?.displayName || '';
      return aName.localeCompare(bName, 'fr');
    });
    return ids;
  }, [conversation.participantIds, conversation.createdBy, effectiveAdminIds, userMap]);

  const handleRename = async (e: FormEvent) => {
    e.preventDefault();
    if (!isGroupAdmin || busy) return;
    const clean = titleDraft.trim();
    if (clean === conversation.title.trim()) return;
    setErrorMsg('');
    setFeedbackMsg('');
    setBusy(true);
    try {
      await renameGroup(conversation.id, clean);
      setFeedbackMsg('Nom du groupe mis à jour.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de renommer ce groupe.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddMembers = async () => {
    if (!isGroupAdmin || selectedToAdd.length === 0 || busy) return;
    setErrorMsg('');
    setFeedbackMsg('');
    setBusy(true);
    try {
      await addGroupMembers(
        conversation.id,
        conversation.participantIds,
        selectedToAdd
      );
      setSelectedToAdd([]);
      setFeedbackMsg('Membres ajoutés au groupe.');
    } catch {
      setErrorMsg('Impossible d’ajouter ces membres au groupe.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!isGroupAdmin || busy) return;
    setErrorMsg('');
    setFeedbackMsg('');
    setBusy(true);
    try {
      await removeGroupMember(
        conversation.id,
        conversation.participantIds,
        conversation.groupAdminIds || [],
        memberId,
        conversation.createdBy,
        isCreator
      );
      setConfirmRemoveId(null);
      setFeedbackMsg('Membre retiré du groupe.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de retirer ce membre du groupe.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdmin = async (memberId: string, makeAdmin: boolean) => {
    if (!isCreator || busy) return;
    setErrorMsg('');
    setFeedbackMsg('');
    setBusy(true);
    try {
      await setGroupMemberAdmin(
        conversation.id,
        conversation.groupAdminIds || [],
        memberId,
        makeAdmin,
        conversation.createdBy
      );
      setFeedbackMsg(
        makeAdmin
          ? 'Ce membre est maintenant admin du groupe.'
          : 'Statut admin retiré pour ce membre.'
      );
    } catch {
      setErrorMsg('Impossible de modifier le rôle dans le groupe.');
    } finally {
      setBusy(false);
    }
  };

  const canRemoveTarget = (memberId: string): boolean => {
    if (memberId === conversation.createdBy) return false;
    if (conversation.participantIds.length <= 2) return false;
    if (isCreator) return true;
    if (isGroupAdmin && !effectiveAdminIds.includes(memberId)) return true;
    return false;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="group-info-title"
      className="fixed inset-0 z-[70] bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto shadow-xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-5 h-5 text-[#257a1b] shrink-0" aria-hidden="true" />
            <h3
              id="group-info-title"
              className="font-display text-lg font-bold text-[#141414] truncate"
            >
              Infos du groupe
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#f5f7f5] text-[#4b524c] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <p
            role="alert"
            className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {errorMsg}
          </p>
        )}
        {feedbackMsg && (
          <p
            role="status"
            className="p-2.5 rounded-xl bg-[#eef7ec] border border-[#cde5c8] text-xs text-[#1a5c12]"
          >
            {feedbackMsg}
          </p>
        )}

        {/* Nom du groupe */}
        {isGroupAdmin ? (
          <form onSubmit={handleRename} className="space-y-1.5">
            <label
              htmlFor="group-title-edit"
              className="text-xs font-semibold text-[#4b524c]"
            >
              Nom du groupe
            </label>
            <div className="flex items-center gap-2">
              <input
                id="group-title-edit"
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                maxLength={120}
                className="flex-1 min-h-[40px] px-3 rounded-xl border border-[#c7cec7] focus:border-[#257a1b] text-sm"
              />
              <button
                type="submit"
                disabled={
                  busy ||
                  titleDraft.trim().length < 2 ||
                  titleDraft.trim() === conversation.title.trim()
                }
                className="min-h-[40px] px-3.5 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-xs font-semibold disabled:opacity-45 cursor-pointer shrink-0"
              >
                Enregistrer
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3 rounded-xl bg-[#f5f7f5] border border-[#dde2dd]">
            <p className="text-xs font-semibold text-[#4b524c]">Nom du groupe</p>
            <p className="text-sm font-bold text-[#141414] mt-0.5">
              {conversation.title || 'Groupe de discussion'}
            </p>
          </div>
        )}

        {/* Rappel de permission */}
        <p className="text-[11px] text-[#4b524c] leading-relaxed bg-[#f5f8f4] border border-[#dde6db] rounded-xl p-2.5">
          {isCreator
            ? 'Vous êtes le créateur : vous pouvez ajouter/retirer des membres et désigner ou retirer des admins de ce groupe.'
            : isGroupAdmin
              ? 'Vous êtes admin de ce groupe : vous pouvez ajouter ou retirer des membres ordinaires.'
              : 'Seuls le créateur du groupe et les membres qu’il désigne comme admins peuvent ajouter ou retirer des membres.'}
        </p>

        {/* Liste des membres actuels */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#4b524c]">
            Membres ({conversation.participantIds.length})
          </p>
          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            {orderedParticipantIds.map((memberId) => {
              const member = userMap.get(memberId);
              const memberIsCreator = memberId === conversation.createdBy;
              const memberIsAdmin = effectiveAdminIds.includes(memberId);
              const showRemove = canRemoveTarget(memberId);
              const showAdminToggle = isCreator && !memberIsCreator;
              const displayName = member?.displayName || 'Membre';
              const isConfirming = confirmRemoveId === memberId;

              return (
                <div
                  key={memberId}
                  className="p-3 rounded-xl border border-[#dde2dd] bg-white space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141414] truncate">
                        {displayName}
                        {memberId === currentUserId ? ' (vous)' : ''}
                      </p>
                      {(member?.position || member?.email) && (
                        <p className="text-xs text-[#4b524c] truncate">
                          {member?.position || member?.email}
                        </p>
                      )}
                    </div>
                    {memberIsCreator ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#257a1b] text-white text-[10px] font-semibold shrink-0">
                        Créateur
                      </span>
                    ) : memberIsAdmin ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eef7ec] border border-[#cde5c8] text-[#1a5c12] text-[10px] font-semibold shrink-0">
                        <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                        Admin du groupe
                      </span>
                    ) : null}
                  </div>

                  {(showAdminToggle || showRemove) && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {showAdminToggle && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleToggleAdmin(memberId, !memberIsAdmin)
                          }
                          className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-[#cde5c8] bg-[#eef7ec] hover:bg-[#dfeedc] text-[#1a5c12] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {memberIsAdmin ? (
                            <>
                              <ShieldOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Retirer admin</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Nommer admin</span>
                            </>
                          )}
                        </button>
                      )}

                      {showRemove &&
                        (isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRemoveMember(memberId)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmRemoveId(null)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#f5f7f5] hover:bg-[#e8ece8] text-[#141414] text-[11px] font-semibold cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmRemoveId(memberId)}
                            className="inline-flex items-center gap-1 min-h-[32px] px-2.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-800 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <UserMinus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Retirer</span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {isGroupAdmin && conversation.participantIds.length <= 2 && (
            <p className="text-[11px] text-[#4b524c]">
              Un groupe doit conserver au moins 2 participants.
            </p>
          )}
        </div>

        {/* Ajouter des membres (créateur ou admin du groupe uniquement) */}
        {isGroupAdmin && (
          <div className="space-y-2 pt-2 border-t border-[#dde2dd]">
            <p className="text-xs font-semibold text-[#141414] flex items-center gap-1.5">
              <UserPlus className="w-3.5 h-3.5 text-[#257a1b]" aria-hidden="true" />
              <span>Ajouter des membres ({availableToAdd.length})</span>
            </p>
            {availableToAdd.length === 0 ? (
              <p className="p-2.5 rounded-xl bg-[#f5f7f5] text-xs text-[#4b524c]">
                Tous les membres validés sont déjà dans ce groupe.
              </p>
            ) : (
              <>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {availableToAdd.map((m) => {
                    const checked = selectedToAdd.includes(m.uid);
                    return (
                      <label
                        key={m.uid}
                        className="flex items-center gap-3 p-2.5 rounded-xl border border-[#dde2dd] hover:bg-[#f5f7f5] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedToAdd((prev) =>
                              prev.includes(m.uid)
                                ? prev.filter((id) => id !== m.uid)
                                : [...prev, m.uid]
                            )
                          }
                          className="accent-[#257a1b] w-4 h-4"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#141414] truncate">
                            {m.displayName}
                          </p>
                          <p className="text-xs text-[#4b524c] truncate">
                            {m.position || m.email}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={busy || selectedToAdd.length === 0}
                  onClick={handleAddMembers}
                  className="w-full min-h-[42px] px-4 rounded-xl bg-[#257a1b] hover:bg-[#1a5c12] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Ajouter au groupe ({selectedToAdd.length})
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
