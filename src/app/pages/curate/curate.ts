import { Component, inject, OnInit, signal } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { EvidenceBasis, NcVariantAssessment, Pathomechanism, PUBLISHED, VariantClass, VariantKind } from '../../service/models';
import { AddVariantComponent, NcVariantBundle } from '../../addvariant/addvariant.component';
import { NotificationService } from '../../service/notification.service';
import { GeneStepResult, GeneCurationWidget } from '../../widgets/genecuration/genesymbolcuration';
import { VariantCategorySelectorComponent } from "../../widgets/variantcategory/variantcategory";
import { PathomechanismCurationComponent } from "../../widgets/pathomechanismwidget/pathomechanismwidget";
import { ConfigService } from '../../service/configService';
import { CurationService } from '../../service/curation_service';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import {  CitationListComponent } from "../../widgets/citationwidget/citation";
import { MatIconModule } from "@angular/material/icon"; 
import { CitationEntry } from '../../service/models';
import { CitationFormComponent } from "../../widgets/citationform/citationform";

export interface AddVariantDialogData {
  rowId: string;
  kind: VariantKind;
}



@Component({
  selector: 'app-curate',
  imports: [
    CommonModule,
    FormsModule,
    MatDividerModule,
    GeneCurationWidget,
    AddVariantComponent,
    VariantCategorySelectorComponent,
    PathomechanismCurationComponent,
    MatIconModule,
    CitationListComponent,
    CitationFormComponent
],
  templateUrl: './curate.html',
  styleUrl: './curate.css'
})
export class CurationWidget implements OnInit {

  private curationService = inject(CurationService);
  private notificationService = inject(NotificationService);
  private configService = inject(ConfigService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  isEditMode = signal(false);
  editingId = signal<string | null>(null);
  readonly VariantKind = VariantKind;
  currentStep = signal(1); 

    // 2. Data collection from steps
  geneData = signal<GeneStepResult | null>(null);
  variantClass = signal<VariantClass | null>(null);
  pathomechanisms = signal<Pathomechanism[]>([]);
  evidenceBasis = signal<EvidenceBasis>(PUBLISHED);
  citations = signal<CitationEntry[]>([]);
  currentCitation = signal<CitationEntry | null>(null);
  editIndex = signal<number | null>(null);
  addingOrEditingCitation = signal<{ index?: number; entry?: CitationEntry } | null>(null);

  ncVariantBundle = signal<NcVariantBundle|null>(null);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    const variantToEdit = this.curationService.editingVariant();
    if (variantToEdit) {
      this.isEditMode.set(true);
      this.initializeEdit(variantToEdit);
    } else {
      this.isEditMode.set(false);
      this.handleNewCuration();
    }
  }

  /* This is used if we are editing an existing variant. Usually, we will be adding a Citation, so 
    * let's add all of the data and open the corresponding step */
  initializeEdit(assessment: NcVariantAssessment) {
    this.curationService.activeSymbol();
    const activeCuration = this.curationService.currentCuration();
    if (!activeCuration) {
      this.notificationService.showError("Cannot edit because we could not retrieve currently active gene");
      return;
    }
    this.editingId.set(assessment.id);
    this.geneData.set( activeCuration.geneData);
    this.ncVariantBundle.set({ncvariant: assessment.variantCoordinates, clinvarId: assessment.variationId, comment: assessment.comment, alias: assessment.alias});
    this.variantClass.set(assessment.variantCategory);
    this.pathomechanisms.set(assessment.pathomechanisms);
    this.citations.set(assessment.citation);
    this.evidenceBasis.set(assessment.evidenceBasis ?? PUBLISHED);
    this.currentStep.set(5);
  }

  private handleNewCuration(): void {
     const activeCuration = this.curationService.currentCuration();
    if (activeCuration) {
      const initialGene: GeneStepResult = {
        symbol: activeCuration.geneData.symbol,
        hgncId: activeCuration.geneData.hgncId,
        maneId: activeCuration.geneData.maneId
      };
      this.geneData.set(initialGene);
      this.currentStep.set(2); 
      this.notificationService.showSuccess(`Initialized workspace for ${initialGene.symbol}`);
    } else {
      this.notificationService.showError("Could not initialize gene curation. Go back to setup page!")
    }
  }

  private loadExistingCuration(id: string): void{
    console.log("loadExistingCuration ????")
    this.notificationService.showError(`IMPLEMENT ME- handle existing ${id}`)
  }

  private updateStep(step: number): void {
    const isEditMode = this.isEditMode();
    if (isEditMode) return;
    this.currentStep.set(step);
  }

  onGeneStepComplete(result: GeneStepResult) {
    this.geneData.set(result);
    this.updateStep(2); 
    this.notificationService.showSuccess(`Retrieved HGNC data for ${this.geneData()?.symbol}`)
  }

  // check if we already have curated this variant before saving it!
  onVariantStepComplete(variantAccepted: NcVariantBundle) {
    const dup = this.curationService.findDuplicate(
    variantAccepted.ncvariant,
        this.isEditMode() ? this.editingId() : null
      );
      if (dup) {
        this.notificationService.showError(
          'This variant is already in the curation. Open it from the Annotations page to edit it.'
        );
        return;
      }
    this.ncVariantBundle.set(variantAccepted);
    this.updateStep(3); 
  }

  onCategoryStepComplete(category: VariantClass) {
    this.variantClass.set(category);
    this.updateStep(4);
  }

  onPathomechanismStepComplete(pathomechanisms: Pathomechanism[]): void {
    this.pathomechanisms.set(pathomechanisms);
    this.updateStep(5);
  }

  onCitationSaved(entry: CitationEntry) {
    // If the citation already exists, replace it, otherwise push
    this.citations.update(list => {
        const index = list.findIndex(e => e.citation.pmid === entry.citation.pmid);
        if (index >= 0) {
            list[index] = entry;
        } else {
            list.push(entry);
        }
        return [...list]; // return new array to trigger signals
    });
}

onCitationRemoved(entry: CitationEntry) {
    this.citations.update(list => list.filter(e => e.citation.pmid !== entry.citation.pmid));
}


// Called when user clicks "Add"
onAddCitation() {
  this.addingOrEditingCitation.set({}); // new entry
}

  // Called when user clicks "Edit"
  onEditCitation(event: { index: number; entry: CitationEntry }) {
    this.addingOrEditingCitation.set(event);
  }

  onDeleteCitation(index: number) {
    this.citations.update(list => list.filter((_, i) => i !== index));
  }

  // Called when form saves
  onCitationFormSave(entry: CitationEntry) {
    const edit = this.addingOrEditingCitation();
    this.citations.update(list => {
      if (edit?.index != null) {
        list[edit.index] = entry; // edit existing
      } else {
        list.push(entry); // add new
      }
      return [...list];
    });
    this.addingOrEditingCitation.set(null);
    this.currentStep.set(7);
  }

  // Called when PMID form cancels
  onCitationFormCancel() {
    this.addingOrEditingCitation.set(null);
  }

  finishCitationStep() {
    this.currentStep.set(6);
  }


  goToReview() {
    if (this.citations().length === 0) {
      this.notificationService.showError("Add at least one citation");
      return;
    }
    this.currentStep.set(6);
  }

  resetToStep(step: number) {
    console.log("Reset to step", step)
    if (step <= 5) this.citations.set([]);
    if (step <= 4) this.pathomechanisms.set([]);
    if (step <= 3) this.variantClass.set(null);
    if (step <= 2) this.ncVariantBundle.set(null);
    if (step <= 1) this.geneData.set(null);
    this.currentStep.set(step);
  }

  resetForm() {
    this.curationService.setEditingVariant(null);
    this.router.navigate(['/curate']); 
    this.resetToStep(1);
  }

  async onFinalSave() {
    const varCateg = this.variantClass();
    if (! varCateg) {
      this.notificationService.showError("Cannot save without variant category");
      return;
    }
    const variantBundle = this.ncVariantBundle();
    if (! variantBundle) {
       this.notificationService.showError("Cannot save without variant data");
      return;
    }
    const editMode = this.isEditMode();
    const editId = this.editingId();
    if (this.curationService.findDuplicate(variantBundle.ncvariant, editMode ? editId : null)) {
      this.notificationService.showError('Cannot save: this variant already exists in the curation.');
      return;
    }
    const pathomechanism = this.pathomechanisms();
    if (! pathomechanism) {
      this.notificationService.showError("Cannot save without variant pathomechanism");
      return;
    }

  
    const citations = this.citations();
    const clinVarOnly = this.evidenceBasis().kind === 'clinvarOnly';
    if (!clinVarOnly && (! citations || citations.length === 0)) {
       this.notificationService.showError("Cannot save without citation/marking as clinvar only");
      return;
    }
    const currentOrcid = this.configService.getOrcid();
    if (! currentOrcid) {
         this.notificationService.showError("Cannot save without valid ORCID");
      return;
    }
    const curation = this.configService.createCurationEvent(currentOrcid);

   
    let assessId = String(crypto.randomUUID());
    if (editMode && editId) {
      assessId = editId;
    }

    const ncAssess: NcVariantAssessment = {
      id: assessId,
      variantCoordinates: variantBundle.ncvariant,
      variantCategory: varCateg,
      pathomechanisms: pathomechanism,
      citation: citations,
      biocuration: [curation],
      evidenceBasis: citations.length > 0 ? PUBLISHED : this.evidenceBasis(),
    };
    const clinVarId = variantBundle.clinvarId;
    if (clinVarId) {
      ncAssess.variationId = clinVarId;
    }
    const comment = variantBundle.comment;
    if (comment) {
      ncAssess.comment = comment;
    }
    const alias = variantBundle.alias;
    if (alias) {
      ncAssess.alias = alias;
    }
    this.curationService.setEditingVariant(null);
    try {
        this.curationService.upsertVariant(ncAssess);
        await this.curationService.saveActiveCurationToDisk();
        this.notificationService.showSuccess("Variant assessment saved.");
        console.log("variant assessment saved: ", ncAssess);
        this.router.navigate(["/annots"]);
    } catch (err) {
        this.notificationService.showError(`Save failed: ${err}`);
    }
  }

  onClinvarOnly() {
    const orcid = this.configService.getOrcid();
    if (!orcid) {
      this.notificationService.showError('Set your ORCID on the Setup page first.');
      return;
    }
    if (!this.ncVariantBundle()?.clinvarId) {
      this.notificationService.showError('Add the ClinVar variation ID first.');
      return;
    }
    this.citations.set([]);
    this.evidenceBasis.set({
      kind: 'clinvarOnly',
      checked: this.configService.createCurationEvent(orcid),
    });
    this.finishCitationStep();
  }



}
