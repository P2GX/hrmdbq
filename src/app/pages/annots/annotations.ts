import { Component, computed, effect, inject, OnInit, signal } from '@angular/core';
import { MatDividerModule } from '@angular/material/divider';
import { MatTableModule, MatTableDataSource } from '@angular/material/table';
import { CommonModule } from '@angular/common';
import { CurationService } from '../../service/curation_service'; 
import { NcVariant, NcVariantAssessment, EvidenceSource, WebResource, createWebResource } from '../../service/models';
import { MatIconModule } from "@angular/material/icon";
import { ConfigService } from '../../service/configService';
import { NotificationService } from '../../service/notification.service';
import { MatSelectModule } from "@angular/material/select";
import { FormsModule } from '@angular/forms'; 
import { MatInputModule } from '@angular/material/input'; 
import { MatDialog } from '@angular/material/dialog';
import { ResourceDialogComponent } from '../../widgets/resourcedialog';
import { MatCardModule } from "@angular/material/card";
import { NoteDialogComponent } from '../../widgets/notedialog';
import { Router } from '@angular/router';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';


@Component({
  selector: 'app-annotations',
  imports: [
    CommonModule,
    FormsModule,
    MatDividerModule,
    MatExpansionModule,
    MatInputModule,
    MatTableModule,
    MatIconModule,
    MatSelectModule,
    MatCardModule,
    MatButtonModule,
  MatTooltipModule,
],
  templateUrl: './annotations.html',
  styleUrl: './annotations.css'
})
export class AnnotationTable implements OnInit {


    public curationService = inject(CurationService);
    private configService = inject(ConfigService);
    private notificationService = inject(NotificationService);
    private dialog = inject(MatDialog);
    private router = inject(Router);
 

    displayedColumns: string[] = ['label', 'category', 'alias', 'actions'];
    editingVariant = signal<NcVariantAssessment | null>(null);

    readonly categoryLabels: Record<string, string> = {
      utr5: "5' UTR", utr3: "3' UTR", microRNA: 'microRNA', lncRNA: 'lncRNA',
      tRNA: 'tRNA', snRNA: 'snRNA', snoRNA: 'snoRNA', ICR: 'ICR',
      promoter: 'Promoter', enhancer: 'Enhancer',
      multiGene: 'Multi-gene', ThreePrimeFlanking: "3' flanking",
    };

    readonly dataSource = new MatTableDataSource<NcVariantAssessment>([]);

    readonly activeGeneSymbol = computed(() => 
      this.curationService.currentCuration()?.geneData.symbol ?? 'No Gene Selected'
    );
    readonly isFileLoaded = computed(() => {
      return this.curationService.isGeneLoaded() && !!this.curationService.currentCuration();
    });

    readonly variantCount = computed(() => {
      return this.curationService.variants().length
    });

    /* Web resources that will be shown. By default, we always show a link to the ClinVar page for the gene */
  resources = computed<WebResource[]>(() => {
    const symbol = this.activeGeneSymbol();
    if (!symbol) return [];
    const rawResources = this.curationService.currentCuration()?.webResources ?? [];
    const filteredResources = rawResources.filter(r => r.name !== "ClinVar");
    const url = `https://www.ncbi.nlm.nih.gov/clinvar/?gene=${symbol}&term=%22${symbol}%22%5BGENE%5D`;
    const clinvarResource = createWebResource("ClinVar", url);
    return [...filteredResources, clinvarResource];
  });

 
  constructor() {
    effect(() => {
      this.dataSource.data = this.curationService.variants();
    });
  }

  ngOnInit(): void {
    this.curationService.setEditingVariant(null);
    if (!this.isFileLoaded()) {
      this.notificationService.showError("No active curation found. Return to setup to initialize gene.");
    }
  }
  

  /**
   * Helper to extract a display label from the variant enum
   */
  getVariantLabel(variant: NcVariant): string {
    if ('hgvs' in variant) return variant.hgvs.hgvs;
    if ('structural' in variant) return variant.structural.label;
    if ('intergenic' in variant) return variant.intergenic.gHgvs;
    return 'Unknown Variant';
  }

  /**
   * Helper to get the gene symbol safely
   */
  getGeneSymbol(variant: NcVariant): string {
    if ('hgvs' in variant) return variant.hgvs.symbol;
    if ('structural' in variant) return variant.structural.geneSymbol;
    if ('intergenic' in variant) return variant.intergenic.symbol || 'n/a';
    return "n/a"  
  }

   
  exportData(): void {
    const curation = this.curationService.currentCuration();
    console.log("Export data, current curation=", curation);
    if (! curation) {
      this.notificationService.showError("Could not save curation because GeneCuration object was null");
      return;
    }
    this.curationService.saveActiveCurationToDisk()
      .then(() => {
        this.notificationService.showSuccess(`Saved Curation for ${curation.geneData.symbol}.`);
        this.curationService.clearChanges();
      })
      .catch((error) => {
        this.notificationService.showError(`Failed to save curation: ${error}.`);
      });
  }


 openAddResourceDialog() {
    const dialogRef = this.dialog.open(ResourceDialogComponent, {
      width: '400px'
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // Result contains { name, url } from the dialog
        this.curationService.addWebResource(result.name, result.url);
      }
    });
  }

  openAddNoteDialog() {
    const dialogRef = this.dialog.open(NoteDialogComponent, {
      width: '600px', // Wider for the text area
      disableClose: true // Prevent accidental closing while typing long notes
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.curationService.addGeneNote(result.title, result.content);
      }
    });
  }

  deleteNote(noteId: string): void {
    this.curationService.removeGeneNote(noteId);
  }

  addNewVariantCuration() {
     this.router.navigate(["/curate"]);
  }

  goToSetup() {
    this.router.navigate(["/setup"]);
  }

  editVariant(row: NcVariantAssessment) {
    this.editingVariant.set(row);
    this.curationService.setEditingVariant(row);
    this.router.navigate(["curate", row.id]);
  } 

  viewVariant(row: NcVariantAssessment) {
    this.editingVariant.set(row);
    this.curationService.setEditingVariant(row);
    this.router.navigate(["view"]);
  } 


  deleteVariant(row: NcVariantAssessment): void {
    const label = this.getVariantLabel(row.variantCoordinates);
    const confirmed = confirm(`Are you sure you want to delete the curation for ${label}? This action cannot be undone until you reload the file.`);
    if (confirmed) {
      this.curationService.deleteVariant(row.id);
    }
  }

}
