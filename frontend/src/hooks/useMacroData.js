import { useState, useEffect } from 'react';
import ApiService from '../services/apiService';

export function useMacroData() {
  const [indicators, setIndicators] = useState([]);
  const [markets, setMarkets] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [ind, mkt] = await Promise.all([
          ApiService.getIndicators(),
          ApiService.getFinancialMarkets()
        ]);
        setIndicators(ind);
        setMarkets(mkt);
      } catch (err) {
        console.error('Failed to load macroeconomic benchmark data', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return { indicators, markets, loading };
}

export default useMacroData;
