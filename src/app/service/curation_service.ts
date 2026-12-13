import { Injectable, signal, computed, inject, NgZone } from '@angular/core';
import { invoke } from '@tauri-apps/api/core';
import { GeneCuration, GeneCurationFile, GeneNote, HgncBundle, HrmdbqSettings, NcVariant, NcVariantAssessment, PUBLISHED, WebResource } from './models';
import { NotificationService } from './notification.service';
import { ConfigService } from './configService';


@Injectable({
  providedIn: 'root'
})
export class CurationService {

  private ngZone = inject(NgZone);
  private notificationService = inject(NotificationService);
  private configService = inject(ConfigService);

  private _curationDirectory = signal<string>('');
  readonly curationDirectory = this._curationDirectory.asReadonly();
  private _curationFileList = signal<GeneCurationFile[]>([]);
  readonly curationFileList = this._curationFileList.asReadonly();

  private _currentCuration = signal<GeneCuration | null>(null);
  readonly currentCuration = this._currentCuration.asReadonly();
  /* The following is used if the user chooses to edit an existing curation */
  private _editingVariant = signal<NcVariantAssessment | null>(null);
  readonly editingVariant = this._editingVariant.asReadonly();

  private _hasUnsavedChanges = signal<boolean>(false);
  readonly hasUnsavedChanges = this._hasUnsavedChanges.asReadonly();

  clearChanges(): void {
    this._hasUnsavedChanges.set(false);
  }

  // 4. Helper Computeds
  readonly isGeneLoaded = computed(() => !!this._currentCuration());
  readonly activeSymbol = computed(() => this._currentCuration()?.geneData.symbol ?? '');
  readonly variants = computed(() => this._currentCuration()?.annotations ?? []);

 

  readonly fileName = computed(() => {
    const path = this._curationDirectory();
    return path ? path.split(/[/\\]/).pop() : '';
    });

  
  readonly count = computed(() => this.variants().length);

  constructor() {}

  async initialize() {
    try {
      // Just fetch settings first to see if a file path already exists
      const settings = await invoke<HrmdbqSettings>('get_settings');
      if (settings.hrmdata_dir_path) {
        this._curationDirectory.set(settings.hrmdata_dir_path);
        this.loadCurationFileList();
      } else {
        this.notificationService.showError("Initialize curaton directory before starting work");
      }
      this._currentCuration.set(null);
    } catch (err) {
      console.error('Auto-load failed:', err);
    }
  }

  async loadCurationFileList() {
    const directory = this.curationDirectory();
    if (!directory) return;
    try {
      const res = await invoke<{ files: GeneCurationFile[]; failed: { path: string; error: string }[] }>(
        'get_gene_curation_list', { directory });
      this._curationFileList.set([...res.files]);
      this.notificationService.showSuccess(`Loaded ${res.files.length} curation files.`);
      if (res.failed.length) {
        this.notificationService.showWarning(
          `${res.failed.length} file(s) could not be read: ` +
          res.failed.map(f => f.path.split(/[/\\]/).pop()).join(', '));
      }
    } catch (err) {
      this.notificationService.showError(`Error scanning directory: ${err}`);
    }
  }


 
  async selectCurationDirectory() {
    try {
      const response = await invoke<{evaluations: GeneCurationFile[], path: string}>('select_curation_directory');
      const curation_files = response.evaluations;
      const curation_dir = response.path;
      this._curationFileList.set([...curation_files]);
      this._curationDirectory.set(curation_dir);
      this.loadCurationFileList();
    } catch (err) {
      this.notificationService.showError(`Failed to load curation directory: ${err}.`);
    }
   
  }

    async loadCurationFile(symbol: string): Promise<boolean> {
      try {
        const gc = await invoke<GeneCuration>('load_gene_curation_file', {symbol:symbol});
        this._currentCuration.set(gc);
        return true;
      } catch (err) {
        console.error('Failed to load file:', err);
        return false;
      }
    }


  async createGeneCuration(symbol: string, hgnc: HgncBundle): Promise<boolean> {
    try {
      const geneCuration = await invoke<GeneCuration>('create_gene_curation', {symbol: symbol, hgnc: hgnc});
      this._currentCuration.set(geneCuration);
      return true;
    } catch(err) {
       this.notificationService.showError(`Could not create gene curation: ${err}.`);
    }
    return false;
  }

  async saveActiveCurationToDisk() {
    const curation: GeneCuration | null = this._currentCuration();
    const directory = this._curationDirectory();
    if (!curation) return;
    const exists = this._curationFileList().some(f => f.geneSymbol === curation.geneData.symbol);
    console.log(`saveActiveCurationToDisk, exists=${exists} curation=${curation}`);
    try {
      if (exists) {
        await invoke('serialize_gene_curation', { curation });
      } else {
        await invoke('save_new_curation', { 
          curation, 
          directory 
        });
        // Refresh the file list so the UI knows the file exists now
        await this.loadCurationFileList();
      }
      
      this._hasUnsavedChanges.set(false);
      this.notificationService.showSuccess("Saved successfully.");
    } catch (err) {
      console.error("TAURI SAVE ERROR:", err);
      this.notificationService.showError(`Save failed: ${err}`);
    }
  }

  addWebResource(name: string, url: string) {
    this._currentCuration.update(current => {
      if (!current) return null;
      const newResource: WebResource = { name, url };
      return {
        ...current,
        webResources: [...(current.webResources || []), newResource]
      };
    });
    this._hasUnsavedChanges.set(true);
  }

  resetCurrentCuration(): void {
    this._currentCuration.set(null);
  }

  addGeneNote(title: string, content: string) {
    this._currentCuration.update(current => {
      if (!current) return null;
      
      const newNote: GeneNote = {
        id: crypto.randomUUID(), 
        title: title,
        content: content,
        dateModified: new Date().toISOString()
      };

      return {
        ...current,
        notes: [...(current.notes || []), newNote]
      };
    });
    this._hasUnsavedChanges.set(true);
  }

  /** Removes a web resource by matching its unique URL */
  removeWebResource(url: string) {
    this._currentCuration.update(current => {
      if (!current) return null;
      return {
        ...current,
        webResources: current.webResources.filter(res => res.url !== url)
      };
    });
    this._hasUnsavedChanges.set(true);
  }

  /** Removes a note by its unique ID */
  removeGeneNote(id: string) {
    this._currentCuration.update(current => {
      if (!current) return null;
      return {
        ...current,
        notes: current.notes.filter(note => note.id !== id)
      };
    });
    this._hasUnsavedChanges.set(true);
  }

  setEditingVariant(row: NcVariantAssessment | null) {
     this._editingVariant.set(row);
  }

  deleteVariant(id: string): void {
    this._currentCuration.update(state => {
      if (!state) return null;

      // Filter by the unique ID string
      return {
        ...state,
        annotations: state.annotations.filter(ann => ann.id !== id)
      };
    });

    this._hasUnsavedChanges.set(true);
    this.notificationService.showSuccess("Curation removed.");
  }

  // update or insert assessment
  upsertVariant(assess: NcVariantAssessment): void {
    this._currentCuration.update(state => {
      if (!state) return null;
      const existingAnnotations = state.annotations ?? [];
      const index = existingAnnotations.findIndex(ann => ann.id === assess.id);
      let newAnnotations = [...existingAnnotations];
      if (index !== -1) {
        newAnnotations[index] = assess;
      } else {
        newAnnotations.push(assess);
      }

      return { ...state, annotations: newAnnotations };
    });

    this._hasUnsavedChanges.set(true);
  }

 // do we need this?
  clear() {
     this.ngZone.run(() => {
        //this._variants.set([]);
      });
  }

  setClinvarOnly(id: string): void {
    const assess = this._currentCuration()?.annotations.find(a => a.id === id);
    if (!assess) return;
    if (!assess.variationId) {
      this.notificationService.showError('Add the ClinVar variation ID first.');
      return;
    }
    const orcid = this.configService.getOrcid();
    if (!orcid) {
      this.notificationService.showError('Set your ORCID on the Setup page first.');
      return;
    }
    this.upsertVariant({
      ...assess,
      evidenceBasis: { kind: 'clinvarOnly', checked: this.configService.createCurationEvent(orcid) },
    });
  }

  setPublished(id: string): void {
    const assess = this._currentCuration()?.annotations.find(a => a.id === id);
    if (assess) this.upsertVariant({ ...assess, evidenceBasis: PUBLISHED });
  }

  private static keyOf(v: NcVariant): string | undefined {
    if ('hgvs' in v) return v.hgvs.variantKey;
    if ('structural' in v) return v.structural.variantKey;
    if ('intergenic' in v) return v.intergenic.variantKey;
    return undefined;
  }

  /** Returns the existing annotation with the same variant, ignoring `excludeId` (the one being edited). */
  findDuplicate(variant: NcVariant, excludeId?: string | null): NcVariantAssessment | undefined {
    const key = CurationService.keyOf(variant);
    if (!key) return undefined;
    return this._currentCuration()?.annotations.find(
      a => a.id !== excludeId && CurationService.keyOf(a.variantCoordinates) === key
    );
  }
}