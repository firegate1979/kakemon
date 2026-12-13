import { useEffect, useRef, useState } from 'react';
import { ShopMedals, ShopTabs } from '../components/ShopNavigation';
import { MedalIcon } from '../components/ui';
import { MONS, partnerMonId } from '../data/monsters';
import { itemAvailable, SHOP_ITEMS, SHOP_SLOTS, shopItem, shopOpen, SLOT_LABELS, type ShopItemId, type ShopSlot } from '../engine/shop';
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
  const [slot, setSlot] = useState<ShopSlot>(wish?.slot ?? 'weapon');
  const [selected, setSelected] = useState<ShopItemId | null>(wish?.id ?? null);
  const [confirmation, setConfirmation] = useState<'buy' | 'equip' | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const item = shopItem(selected);
  const partnerId = partnerMonId(save.partner ?? 'fire', save.partnerStage);
  const unlocked = shopOpen(save.stages, shop);
  const owned = !!item && shop.owned.includes(item.id);
  const equipped = !!item && shop.equipment[item.slot] === item.id;
  const available = !!item && itemAvailable(item, save.stages, shop);
  const missing = item ? Math.max(0, item.price - save.medals) : 0;
  const preview = item ? { ...shop.equipment, [item.slot]: item.id } : shop.equipment;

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
      {!unlocked ? (
        <section className="shop-locked">
          <Mon id={partnerId} size={190} />
          <h1>おみせは もうすぐ！</h1>
          <p>1のしまの ぬしに かつと ひらくよ。</p>
        </section>
      ) : (
        <>
          <div className="shop-categories" role="group" aria-label="そうびの しゅるい">
            {SHOP_SLOTS.map((category) => (
              <button key={category} type="button" aria-pressed={slot === category} onClick={() => {
                setSlot(category);
                setSelected(null);
              }}>
                {SLOT_LABELS[category]}{shop.equipment[category] && <span className="shop-equipped-dot" aria-label="そうびちゅう" />}
              </button>
            ))}
          </div>
          <div className="shop-body">
            <section className="shop-preview" aria-label="あいぼうの そうび">
              <div className="shop-preview-art">
                <Mon id={partnerId} equipment={preview} size={portrait ? 158 : 230} />
              </div>
              <div className="shop-item-detail" aria-live="polite">
                <h1>{item?.name ?? MONS[partnerId].name}</h1>
                <p>{item?.description ?? 'しょうひんを タップして ためそう！'}</p>
                {item && !equipped && <span className="shop-try">しちゃく</span>}
              </div>
              {item && (
                <div className="shop-item-actions">
                  {owned ? (
                    <button type="button" className="btn shop-buy" onClick={() => {
                      equipItem(item.slot, equipped ? null : item.id);
                      if (equipped) setSelected(null);
                    }}>{equipped ? 'はずす' : 'つける'}</button>
                  ) : (
                    <>
                      <button type="button" className="btn shop-buy" disabled={!available || missing > 0} onClick={() => setConfirmation('buy')}>
                        {!available ? `ぬしに ${item.wins}かい かつと ひらく` : missing > 0 ? `あと ${missing}メダル` : `${item.price}メダルで かう`}
                      </button>
                      <button type="button" className="btn shop-wish" aria-pressed={shop.wish === item.id} onClick={() => setWish(shop.wish === item.id ? null : item.id)}>
                        {shop.wish === item.id ? '📌 めざすのを やめる' : '📌 これを めざす'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </section>
            <ul className="shop-catalog" data-scroll aria-label={SLOT_LABELS[slot]}>
              {SHOP_ITEMS.filter((entry) => entry.slot === slot).map((entry) => (
                <li key={entry.id}>
                  <button type="button" className="shop-product" aria-pressed={selected === entry.id} onClick={() => setSelected(entry.id)}>
                    <b>{entry.name}</b>
                    <span>
                      {shop.equipment[slot] === entry.id ? 'つけてる' : shop.owned.includes(entry.id) ? 'もってる' : (
                        <>{itemAvailable(entry, save.stages, shop) ? <MedalIcon size={21} /> : <span aria-label="まだ かえない">🔒</span>}{entry.price}</>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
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
