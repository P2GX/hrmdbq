
export enum VariantClass {
  Promoter = 'promoter',
  Enhancer = 'enhancer',
  Utr5 = 'utr5',
  Utr3 = 'utr3',
  MicroRNA = 'microRNA',
  LncRNA = 'lncRNA',
  tRNA = 'tRNA',
  SnRNA = 'snRNA',
  SnoRNA = 'snoRNA',
  ICR = 'ICR',
  MultiGene = 'multiGene',
  ThreePrimeFlanking = 'ThreePrimeFlanking',
}

export interface GeneCurationStats {
  geneSymbol: string;
  variantCategoryCounts: Record<VariantClass, number>;
  total: number;
}

export const VARIANT_CLASS_LABELS: Record<string, string> = {
  promoter: 'Promoter', enhancer: 'Enhancer',
  utr5: "5' UTR", utr3: "3' UTR",
  microRNA: 'microRNA', lncRNA: 'lncRNA', tRNA: 'tRNA', snRNA: 'snRNA', snoRNA: 'snoRNA',
  ICR: 'ICR', multiGene: 'Multi-gene', ThreePrimeFlanking: "3' flanking",
};

export function variantClassLabel(c: string): string {
  return VARIANT_CLASS_LABELS[c] ?? c;
}