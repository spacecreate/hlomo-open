// MarketDashboard.js
// React component for the Bazaar (Commerce module)
// Multi-tenant: scoped to currentCommunity
import React, { useEffect, useState } from 'react';
import { useCommunity } from './CommunityContext';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';
import { Steward } from '../src/utils/broVoice';

function calculateTotalValue(items) {
  return items.reduce((sum, item) => {
    if (item.status === 'for_sale' && item.price) {
      return sum + Number(item.price);
    }
    return sum;
  }, 0);
}

export default function MarketDashboard() {
  const { currentCommunity, loading } = useCommunity();
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('for_sale');
  const [loadingItems, setLoadingItems] = useState(true);

  useEffect(() => {
    async function fetchItems() {
      if (!currentCommunity) return;
      setLoadingItems(true);
      const db = getFirestore();
      const q = query(
        collection(db, 'communities', currentCommunity.id, 'market_items'),
        where('status', 'in', ['for_sale', 'sold'])
      );
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setItems(fetched);
      setLoadingItems(false);
    }
    fetchItems();
  }, [currentCommunity]);

  const filteredItems = items.filter(item => item.status === filter);
  const totalValue = calculateTotalValue(items);

  if (loading || loadingItems) return <div className="text-gray-500">{Steward.say('loading')}</div>;
  if (!items.length) return <div className="text-gray-500">{Steward.say('empty')}</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-hlomo-blue">Community Bazaar</h1>
        <div>
          <span className="font-semibold mr-2">Total Listing Value:</span>
          <span className="text-hlomo-orange">R{totalValue.toLocaleString()}</span>
        </div>
      </div>
      <div className="mb-6">
        <button
          className={`px-4 py-2 rounded mr-2 ${filter === 'for_sale' ? 'bg-hlomo-orange text-white' : 'bg-gray-200'}`}
          onClick={() => setFilter('for_sale')}
        >For Sale</button>
        <button
          className={`px-4 py-2 rounded ${filter === 'sold' ? 'bg-hlomo-blue text-white' : 'bg-gray-200'}`}
          onClick={() => setFilter('sold')}
        >Sold</button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {filteredItems.map(item => (
          <div key={item.id} className="border rounded-lg p-4 bg-white shadow-md">
            <div className="font-bold text-lg mb-2">{item.title}</div>
            <div className="mb-2 text-hlomo-orange">R{item.price}</div>
            <div className="mb-2 text-gray-700">{item.description}</div>
            <div className="mb-2 text-sm text-gray-500">Seller: {item.sellerName || item.sellerId}</div>
            {item.photoUrl && (
              <img src={item.photoUrl} alt={item.title} className="w-full h-40 object-cover rounded" />
            )}
            <div className="mt-2 text-xs text-gray-400">Status: {item.status}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
