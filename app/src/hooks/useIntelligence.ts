import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loadBenchmarkDataset, loadIntelligenceBundle, loadPublicationsIndex } from '../services/feedService';
import { services, type AlertRule } from '../services/adapters';
import { CONFIG } from '../services/config';

export function useIntelligenceBundle() {
  return useQuery({
    queryKey: ['intelligence-bundle'],
    queryFn: () => loadIntelligenceBundle(),
    staleTime: 5 * 60_000,
  });
}

export function useBenchmarks() {
  return useQuery({
    queryKey: ['gpu-benchmarks'],
    queryFn: () => loadBenchmarkDataset(),
    staleTime: 10 * 60_000,
  });
}

export function usePublications() {
  return useQuery({
    queryKey: ['publications'],
    queryFn: () => loadPublicationsIndex(),
    staleTime: 10 * 60_000,
  });
}

export function useWatchlist() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['watchlist'],
    queryFn: () => services.alerts.listSavedOpportunityIds(),
  });
  const toggle = useMutation({
    mutationFn: (id: string) => services.alerts.toggleSavedOpportunity(id),
    onSuccess: (next) => qc.setQueryData(['watchlist'], next),
  });
  const savedSet = new Set(query.data ?? []);
  return {
    savedIds: query.data ?? [],
    isSaved: (id: string) => savedSet.has(id),
    toggle: (id: string) => toggle.mutate(id),
  };
}

export function useAlertRules() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ['alert-rules'],
    queryFn: () => services.alerts.listRules(),
  });
  const save = useMutation({
    mutationFn: (rule: Omit<AlertRule, 'id' | 'createdAt' | 'deliveryMode'>) => services.alerts.saveRule(rule),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-rules'] }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => services.alerts.deleteRule(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-rules'] }),
  });
  return { rules: query.data ?? [], isLoading: query.isLoading, save, remove };
}

/** Updates document title, meta description and canonical link per route. */
export function usePageMeta({ title, description, path }: { title: string; description: string; path: string }) {
  useEffect(() => {
    const fullTitle = `${title} · DeLeon Systems`;
    document.title = fullTitle;
    const setMeta = (selector: string, attr: string, content: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement('meta');
        if (selector.includes('property=')) el.setAttribute('property', selector.split('"')[1]!);
        else el.setAttribute('name', selector.split('"')[1]!);
        document.head.appendChild(el);
      }
      el.setAttribute(attr, content);
    };
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', fullTitle);
    setMeta('meta[property="og:description"]', 'content', description);
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.rel = 'canonical';
      document.head.appendChild(link);
    }
    link.href = `${CONFIG.siteUrl}${path}`;
  }, [title, description, path]);
}
