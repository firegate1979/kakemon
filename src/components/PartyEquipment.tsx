import { EQUIPMENT_CATALOG, SHOP_SLOTS, SLOT_LABELS, shopItem, type ShopItem } from '../engine/shop';
import { EquipmentIcon } from '../monsters/EquipmentArt';
import { useGame } from '../store/gameStore';
import { EquipmentStars } from './EquipmentReward';

export function PartyEquipmentButton({ onClick }: { onClick: () => void }) {
  const shop = useGame((s) => s.save.shop);
  const hasEmptySlot = EQUIPMENT_CATALOG.some((item) => shop.owned.includes(item.id) && !shop.equipment[item.slot]);
  return (
    <button type="button" className="party-gear-pill" aria-label="あいぼうの そうび" onClick={onClick}>
      ⚔そうび
      {hasEmptySlot && <span role="img" aria-label="つけられる そうびが あるよ">✨</span>}
    </button>
  );
}

export function PartyEquipment() {
  const shop = useGame((s) => s.save.shop);
  const equipItem = useGame((s) => s.equipItem);
  const owned = EQUIPMENT_CATALOG.filter((item) => shop.owned.includes(item.id));

  function changeEquipment(item: ShopItem) {
    equipItem(item.slot, shop.equipment[item.slot] === item.id ? null : item.id);
  }

  return (
    <section className="party-surface" aria-labelledby="party-gear-title">
      <h2 id="party-gear-title">あいぼうの そうび</h2>
      {owned.length === 0 && <p>まだ そうびを もっていないよ。</p>}
      <ul className="party-gear-list" aria-label="もっている そうび">
        {SHOP_SLOTS.map((slot) => (
          <li key={slot} className="party-gear-group">
            <h3>{SLOT_LABELS[slot]}</h3>
            <p>いまの そうび：{shopItem(shop.equipment[slot])?.name ?? 'なし'}</p>
            {owned.filter((item) => item.slot === slot).map((item) => {
              const equipped = shop.equipment[slot] === item.id;
              return (
                <button key={item.id} type="button" className="shop-product equipment-frame" data-rarity={item.rarity}
                  aria-pressed={equipped} onClick={() => changeEquipment(item)}>
                  <EquipmentIcon id={item.id} />
                  <span className="shop-product-name">
                    <b>{item.name}</b>
                    <small>{item.description}</small>
                  </span>
                  <span className="shop-product-meta">
                    <EquipmentStars rarity={item.rarity} />
                    {equipped ? 'はずす' : 'つける'}
                  </span>
                </button>
              );
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}
