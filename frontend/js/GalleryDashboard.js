// GalleryDashboard.js
// React component for Media Vault (Gallery module)
// Multi-tenant: scoped to currentCommunity
import React, { useEffect, useState } from 'react';
import { useCommunity } from './CommunityContext';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import { Steward } from '../src/utils/broVoice';

export default function GalleryDashboard() {
  const { currentCommunity, loading } = useCommunity();
  const [photos, setPhotos] = useState([]);
  const [loadingPhotos, setLoadingPhotos] = useState(true);

  useEffect(() => {
    async function fetchPhotos() {
      if (!currentCommunity) return;
      setLoadingPhotos(true);
      const db = getFirestore();
      const q = collection(db, 'communities', currentCommunity.id, 'gallery');
      const snapshot = await getDocs(q);
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPhotos(fetched);
      setLoadingPhotos(false);
    }
    fetchPhotos();
  }, [currentCommunity]);

  if (loading || loadingPhotos) return <div className="text-gray-500">{Steward.say('loading')}</div>;
  if (!photos.length) return <div className="text-gray-500">{Steward.say('empty')}</div>;

  return (
    <div className="container mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-hlomo-blue mb-8">Media Vault</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {photos.map(photo => (
          <div key={photo.id} className="border rounded-lg p-4 bg-white shadow-md">
            <img src={photo.url} alt={photo.title || 'Gallery Photo'} className="w-full h-40 object-cover rounded mb-2" />
            <div className="font-bold text-lg mb-2">{photo.title}</div>
            <div className="mb-2 text-gray-700">{photo.description}</div>
            <button className="bg-hlomo-blue text-white px-4 py-2 rounded mt-2" onClick={() => window.open(photo.url, '_blank')}>Download</button>
          </div>
        ))}
      </div>
    </div>
  );
}
