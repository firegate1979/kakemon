import { useRef, useState } from 'react';
import type { TeamPower } from '../engine/party';
import { EQUIPMENT_CATALOG, SHOP_SLOTS, SLOT_LABELS, shopItem, type ShopItem } from '../engine/shop';
import { EquipmentIcon } from '../monsters/EquipmentArt';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';
import { TeamPowerPanel } from './ChallengeBadges';
import { EquipmentStars } from './EquipmentReward';

export function PartyEquipment({ partnerId, power }: { partnerId: string; power: TeamPower }) {
  const shop = useGame((s) => s.save.shop);
  const equipItem = useGame((s) => s.equipItem);
  const go = useGame((s) => s.go);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [previous, setPrevious] = useState<TeamPower>();
  const owned = EQUIPMENT_CATALOG.filter((item) => shop.owned.includes(item.id));
  const hasEmptySlot = owned.some((item) => !shop.equipment[item.slot]);

  const changeEquipment = (item: ShopItem) => {
    setPrevious(power);
    equipItem(item.slot, shop.equipment[item.slot] === item.id ? null : item.id);
  };

  return (
    <>
      <button type="button" className="party-equipment" aria-haspopup="dialog" aria-label="あいぼうの そうび" onClick={(e) => {
        e.stopPropagation();
        setPrevious(undefined);
        dialog.current?.showModal();
        if (list.current) list.current.scrollTop = 0;
      }}>
        <b>⚔そうび</b>
        {hasEmptySlot && <span className="party-equipment-badge" role="img" aria-label="つけられる そうびが あるよ">✨</span>}
      </button>
      <dialog ref={dialog} className="party-gear-dialog" aria-labelledby="party-gear-title">
        <header className="party-gear-header">
          <h2 id="party-gear-title">あいぼうの そうび</h2>
          <button type="button" className="btn shop-wish" onClick={() => dialog.current?.close()}>とじる</button>
        </header>
        <div className="party-gear-preview">
          <Mon id={partnerId} size={92} equipment={shop.equipment} />
          <TeamPowerPanel power={power} previous={previous} />
        </div>
        <dl className="party-gear-slots" aria-label="いまの そうび">
          {SHOP_SLOTS.map((slot) => (
            <div key={slot}>
              <dt>{SLOT_LABELS[slot]}</dt>
              <dd>{shopItem(shop.equipment[slot])?.name ?? 'なし'}</dd>
            </div>
          ))}
        </dl>
        <ul className="party-gear-list" data-scroll ref={list} aria-label="もっている そうび">
          {owned.length === 0 && <li>まだ そうびを もっていないよ。</li>}
          {owned.map((item) => {
            const equipped = shop.equipment[item.slot] === item.id;
            return (
              <li key={item.id}>
                <button type="button" className="shop-product equipment-frame" data-rarity={item.rarity}
                  aria-pressed={equipped} onClick={() => changeEquipment(item)}>
                  <EquipmentIcon id={item.id} />
                  <div className="shop-product-name">
                    <b>{item.name}</b>
                    <small>{SLOT_LABELS[item.slot]} · {item.description}</small>
                  </div>
                  <span className="shop-product-meta">
                    <EquipmentStars rarity={item.rarity} />
                    {equipped ? 'はずす' : 'つける'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <footer className="party-gear-footer">
          <button type="button" className="btn shop-buy" onClick={() => {
            dialog.current?.close();
            go('shop');
          }}>🏪 おみせへ いく</button>
        </footer>
      </dialog>
    </>
  );
}
