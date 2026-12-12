use std::{fs, path::{Path, PathBuf}};

use crate::{dto::nc_variant_annotation::{GeneCuration, GeneCurationFile}};

#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FailedFile { pub path: PathBuf, pub error: String }

#[derive(Clone, Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanResult { pub files: Vec<GeneCurationFile>, pub failed: Vec<FailedFile> }


pub fn get_path(curation_files: &Vec<GeneCurationFile>, symbol: &str) -> Option<PathBuf> {
    curation_files
        .iter()
        .find(|gc| gc.gene_symbol == symbol)
        .map(|gc| gc.file.clone())
}

pub fn scan_curation_directory(directory: &Path) -> ScanResult {
    let mut files = Vec::new();
    let mut failed = Vec::new();
    if let Ok(entries) = fs::read_dir(directory) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|s| s.to_str()) != Some("json") { continue; }
            let parsed = fs::read_to_string(&path)
                .map_err(|e| e.to_string())
                .and_then(|c| serde_json::from_str::<GeneCuration>(&c).map_err(|e| e.to_string()));
            match parsed {
                Ok(cur) => files.push(GeneCurationFile { gene_symbol: cur.gene_data.symbol, file: path }),
                Err(error) => failed.push(FailedFile { path, error }),
            }
        }
    }
    files.sort_by(|a, b| a.gene_symbol.to_lowercase().cmp(&b.gene_symbol.to_lowercase()));
    ScanResult { files, failed }
}


pub fn save_gene_curation(
    path: &PathBuf, 
    gene_curation: &GeneCuration
) -> Result<(), String> {
    let mut gc = gene_curation.clone();
    gc.annotations.sort();
    let json_contents = serde_json::to_string_pretty(&gc)
        .map_err(|e| format!("Failed to serialize GeneCuration: {}", e))?;
    fs::write(path, json_contents)
        .map_err(|e| format!("Failed to write file to {:?}: {}", path, e))?;

    println!("Successfully saved GeneCuration to {:?}", path);
    Ok(())
}