import { useEffect, useId, useRef } from 'react';
import { partnerMonId } from '../data/monsters';
import type { EquipmentReward } from '../engine/equipmentRewards';
import { shopItem, type EquipmentRarity } from '../engine/shop';
import { EquipmentIcon } from '../monsters/EquipmentArt';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { HapticButton } from './HapticButton';
import { ChestIcon } from './icons';

export function EquipmentStars({ rarity }: { rarity: EquipmentRarity }) {
  return <span className="equipment-stars" aria-label={`レアど ${rarity}`}>{'★'.repeat(rarity)}</span>;
}

export function EquipmentRewardDialog({ rewards, boss = false, close, openParty }: {
  rewards: readonly EquipmentReward[];
  boss?: boolean;
  close: () => void;
  openParty?: () => void;
}) {
  const save = useGame((s) => s.save);
  const equipItem = useGame((s) => s.equipItem);
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  const grouped = new Map<EquipmentReward['id'], EquipmentReward>();
  for (const reward of rewards) {
    const duplicateMedals = (grouped.get(reward.id)?.duplicateMedals ?? 0) + reward.duplicateMedals;
    grouped.set(reward.id, { id: reward.id, duplicateMedals });
  }

  return (
    <dialog className="equipment-reward-dialog" aria-labelledby={title} ref={dialog} onClose={close}>
      <h2 id={title}>
        {boss && <ChestIcon size={42} />}
        {boss ? '✨ レアそうび ゲット！' : '✨ スペシャルそうび カプセル！'}
      </h2>
      <Mon id={partnerMonId(save.partner ?? 'fire', save.partnerStage)} equipment={save.shop.equipment} size={138} />
      <ul className="equipment-reward-list" data-scroll>
        {[...grouped.values()].map((reward) => {
          const item = shopItem(reward.id);
          if (!item) return null;
          const equipped = save.shop.equipment[item.slot] === item.id;
          return (
            <li className="equipment-frame equipment-reward-row" data-rarity={item.rarity} key={reward.id}>
              <EquipmentIcon id={item.id} />
              <div className="equipment-reward-label">
                <EquipmentStars rarity={item.rarity} />
                <strong>{item.name}</strong>
                {reward.duplicateMedals > 0 && <small>かぶったぶん メダル ＋{reward.duplicateMedals}！</small>}
              </div>
              <button type="button" className="btn shop-buy" disabled={equipped} onClick={() => equipItem(item.slot, item.id)}>
                {equipped ? 'そうび したよ！' : 'すぐ つける！'}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="equipment-reward-actions">
        {openParty && (
          <HapticButton reduced={save.reducedFx} className="btn btn-party" onClick={openParty}>
            なかま・へんせい
          </HapticButton>
        )}
        <button type="button" className="btn btn-primary" autoFocus onClick={() => dialog.current?.close()}>やったね！</button>
      </div>
    </dialog>
  );
}
