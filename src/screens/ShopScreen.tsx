import { TeamPowerPanel } from '../components/ChallengeBadges';
import { teamPower, teamStats } from '../engine/party';
import { unitOf } from '../engine/scale';
import { EquipmentStars } from '../components/EquipmentReward';
import { EquipmentIcon } from '../monsters/EquipmentArt';
import { useEffect, useRef, useState } from 'react';
import { ShopMedals, ShopTabs } from '../components/ShopNavigation';
import { MedalIcon } from '../components/ui';
import { MONS, partnerMonId } from '../data/monsters';
import { EQUIPMENT_CATALOG, EQUIPMENT_HINTS, itemAvailable, SHOP_SLOTS, shopItem, shopOpen, SLOT_LABELS, type ShopItemId, type ShopSlot } from '../engine/shop';
import { useStage } from '../layout/StageContext';
import { Mon } from '../monsters/Mon';
import { useGame } from '../store/gameStore';

export function ShopScreen() {
  const save = useGame((s) => s.save);
  const leaveShop = useGame((s) => s.leaveShop);
  const buyEquipment = useGame((s) => s.buyEquipment);
  const equipItem = useGame((s) => s.equipItem);
  const setWish = useGame((s) => s.setShopWish);
  const { portrait } = useStage();
  const shop = save.shop;
  const wish = shopItem(shop.wish);
  const initial = wish ?? shopItem(SHOP_SLOTS.map((category) => shop.equipment[category]).find(Boolean));
  const [slot, setSlot] = useState<ShopSlot | 'all'>(initial?.slot ?? 'all');
  const [selected, setSelected] = useState<ShopItemId | null>(initial?.id ?? null);
  const [confirmation, setConfirmation] = useState<'buy' | 'equip' | null>(null);
  const catalog = useRef<HTMLUListElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const item = shopItem(selected);
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const unlocked = shopOpen(save.stages, shop);
  const owned = !!item && shop.owned.includes(item.id);
  const equipped = !!item && shop.equipment[item.slot] === item.id;
  const available = !!item && itemAvailable(item, save.stages, shop);
  const missing = item ? Math.max(0, item.price - save.medals) : 0;
  const hidden = !!item && item.source !== 'shop' && !owned;
  const preview = item && !hidden ? { ...shop.equipment, [item.slot]: item.id } : shop.equipment;

  const powerWith = (equipment: typeof preview) => teamPower(teamStats(
    save.party, save.partnerStage, undefined, undefined, unitOf(save.currentDan), equipment, save.plus));
  const [beforeEquip, setBeforeEquip] = useState<ReturnType<typeof powerWith>>();
  const equippedPower = powerWith(shop.equipment);

  useEffect(() => {
    if (confirmation && !dialog.current?.open) dialog.current?.showModal();
    if (!confirmation && dialog.current?.open) dialog.current.close();
  }, [confirmation]);

  return (
    <main className="screen shop-screen" data-reduced={save.reducedFx}>
      <header className="shop-header">
        <button className="btn shop-back" type="button" onClick={leaveShop}>‹ もどる</button>
        <ShopTabs active="shop" />
        <ShopMedals value={save.medals} />
      </header>
      <div className="shop-categories" role="group" aria-label="そうびの しゅるい">
        {(['all', ...SHOP_SLOTS] as const).map((category) => (
          <button key={category} type="button" aria-pressed={slot === category} onClick={() => {
            setBeforeEquip(undefined);
            setSlot(category);
            setSelected(null);
            if (catalog.current) catalog.current.scrollTop = 0;
          }}>
            {category === 'all' ? 'すべて' : SLOT_LABELS[category]}{category !== 'all' && shop.equipment[category] && <span className="shop-equipped-dot" aria-label="そうびちゅう" />}
          </button>
        ))}
      </div>
      <div className="shop-body">
        <section className="shop-preview" data-scroll aria-label="あいぼうの そうび">
          <div className={`shop-preview-art${item ? ' equipment-frame' : ''}`} data-rarity={item?.rarity}>
            <Mon id={partnerId} equipment={preview} size={portrait ? 158 : 196} />
          </div>
          <div className="shop-item-detail" aria-live="polite">
            <h1>{item?.name ?? MONS[partnerId].name}</h1>
            {item && <EquipmentStars rarity={item.rarity} />}
            <p>{hidden && item.source !== 'shop'
              ? EQUIPMENT_HINTS[item.source]
              : item?.description ?? (unlocked ? 'そうびを タップして ためそう！' : '1のしまの ぬしに かつと おかいもの できるよ！')}</p>
            {item && !equipped && !hidden && <span className="shop-try">しちゃく</span>}
          </div>
          <TeamPowerPanel power={powerWith(preview)} previous={beforeEquip ?? equippedPower} />
          {item && !hidden && (
            <div className="shop-item-actions">
              {owned ? (
                <button type="button" className="btn shop-buy" onClick={() => {
                  setBeforeEquip(equippedPower);
                  equipItem(item.slot, equipped ? null : item.id);
                  if (equipped) setSelected(null);
                }}>{equipped ? 'はずす' : 'つける'}</button>
              ) : (
                <>
                  <button type="button" className="btn shop-buy" disabled={!available || missing > 0} onClick={() => setConfirmation('buy')}>
                    {!available ? (unlocked ? `ぬしに ${item.wins}かい かつと ひらく` : '1のしまの ぬしに かつと ひらく') : missing > 0 ? `あと ${missing}メダル` : `${item.price}メダルで かう`}
                  </button>
                  <button type="button" className="btn shop-wish" aria-pressed={shop.wish === item.id} onClick={() => setWish(shop.wish === item.id ? null : item.id)}>
                    {shop.wish === item.id ? '📌 めざすのを やめる' : '📌 これを めざす'}
                  </button>
                </>
              )}
            </div>
          )}
        </section>
        <ul className="shop-catalog" data-scroll ref={catalog} aria-label={slot === 'all' ? 'すべての そうび' : SLOT_LABELS[slot]}>
          {EQUIPMENT_CATALOG.filter((entry) => slot === 'all' || entry.slot === slot).map((entry) => {
            const hasItem = shop.owned.includes(entry.id);
            const limited = entry.source !== 'shop';
            return (
              <li key={entry.id}>
                <button type="button" className="shop-product equipment-frame" data-rarity={entry.rarity}
                  aria-pressed={selected === entry.id} onClick={() => { setBeforeEquip(undefined); setSelected(entry.id); }}>
                  {limited && <EquipmentIcon id={entry.id} silhouette={!hasItem} />}
                  <div className="shop-product-name">
                    <b>{entry.name}</b>
                    {limited && !hasItem && <small>{EQUIPMENT_HINTS[entry.source]}</small>}
                  </div>
                  <span className="shop-product-meta">
                    <EquipmentStars rarity={entry.rarity} />
                    {shop.equipment[entry.slot] === entry.id ? 'つけてる' : hasItem ? 'もってる' : limited ? 'げんてい' : (
                      <span>{itemAvailable(entry, save.stages, shop) ? <MedalIcon size={19} /> : <span aria-label="まだ かえない">🔒</span>} {entry.price}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <dialog ref={dialog} className="shop-confirm" onCancel={() => setConfirmation(null)}>
        {item && confirmation && (
          <>
            <h2>{confirmation === 'buy' ? 'これを かう？' : 'いま つける？'}</h2>
            <p>{item.name}{confirmation === 'buy' && `　${item.price}メダル`}</p>
            <div>
              <button type="button" className="btn shop-wish" onClick={() => setConfirmation(null)} autoFocus>{confirmation === 'buy' ? 'やめる' : 'あとで'}</button>
              <button type="button" className="btn shop-buy" onClick={() => {
                if (confirmation === 'buy') setConfirmation(buyEquipment(item.id) ? 'equip' : null);
                else {
                  setBeforeEquip(equippedPower);
                  equipItem(item.slot, item.id);
                  setConfirmation(null);
                }
              }}>{confirmation === 'buy' ? 'かう' : 'つける'}</button>
            </div>
          </>
        )}
      </dialog>
    </main>
  );
}
