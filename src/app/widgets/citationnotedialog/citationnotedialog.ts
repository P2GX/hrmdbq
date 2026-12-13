import { Component, inject, signal } from '@angular/core';
import { MatDialogRef, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { TextFieldModule } from '@angular/cdk/text-field';

@Component({
  standalone: true,
  imports: [MatDialogModule, FormsModule, MatFormFieldModule, MatInputModule, MatButtonModule, TextFieldModule],
  template: `
    <h2 mat-dialog-title>Citation note</h2>
    <mat-dialog-content>
      <mat-form-field appearance="outline" style="width: 560px; max-width: 80vw; margin-top: 8px;">
        <mat-label>Note</mat-label>
        <textarea matInput
                  [(ngModel)]="text"
                  cdkTextareaAutosize
                  cdkAutosizeMinRows="10"
                  cdkAutosizeMaxRows="25"
                  placeholder="Describe how this paper supports the variant..."></textarea>
      </mat-form-field>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button (click)="ref.close()">Cancel</button>
      <button mat-flat-button color="primary" (click)="ref.close(text)">Done</button>
    </mat-dialog-actions>
  `
})
export class CitationNoteDialogComponent {
  ref = inject(MatDialogRef<CitationNoteDialogComponent>);
  private data = inject<{ note: string }>(MAT_DIALOG_DATA);
  text = this.data.note ?? '';
}