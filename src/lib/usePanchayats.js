import { useCallback, useEffect, useState } from 'react';
import { base44 } from '@/api/base44Client';

// Loads the panchayat list and reports errors instead of hiding them.
export function usePanchayats() {
  const [panchayats, setPanchayats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const list = await base44.entities.Panchayat.list('name', 500);
      setPanchayats(list);
    } catch (err) {
      setPanchayats([]);
      setError(err.message || 'Could not load panchayats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return { panchayats, loading, error, reload: load };
}
