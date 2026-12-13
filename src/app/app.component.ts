import { RouterOutlet, RouterModule } from '@angular/router';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatListModule, MatDivider } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { Component, signal, inject, OnInit, OnDestroy } from "@angular/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ask } from "@tauri-apps/plugin-dialog";
import { CurationService } from "./service/curation_service"

@Component({
  selector: "app-root",
  imports: [RouterOutlet,
      RouterModule,
      MatSidenavModule,
      MatListModule,
      MatIconModule,
      MatButtonModule,
      MatDivider
  ],
  templateUrl: "./app.component.html",
  styleUrl: "./app.component.css",
})
export class AppComponent implements OnInit, OnDestroy{
  private curationService = inject(CurationService);
  private unlistenClose?: () => void;

  isCollapsed = signal(false);


   toggleMenu(): void {
    this.isCollapsed.set(!this.isCollapsed());
  }

  async ngOnInit(): Promise<void> {
    this.unlistenClose = await getCurrentWindow().onCloseRequested(async (event) => {
      if (!this.curationService.hasUnsavedChanges()) return;
      const close = await ask('You have unsaved changes. Close without saving?', {
        title: 'Unsaved changes',
        kind: 'warning',
        okLabel: 'Close without saving',
        cancelLabel: 'Cancel',
      });
      if (!close) event.preventDefault();
    });
  }

  ngOnDestroy(): void {
    this.unlistenClose?.();
  }

}
