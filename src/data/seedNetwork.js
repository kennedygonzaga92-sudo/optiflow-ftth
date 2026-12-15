export const SEED_FOLDERS = [
  { id: "fld-pa", name: "Parauapebas - PA", parentId: null },
  { id: "fld-ctr", name: "Centro", parentId: "fld-pa" },
  { id: "fld-nrt", name: "Setor Norte", parentId: "fld-pa" },
];
export const SEED_POLES = [
  { id: "p1", folderId: "fld-ctr", code: "PST-001", status: "EXECUCAO" },
  { id: "p2", folderId: "fld-nrt", code: "PST-002", status: "PROJETO" },
];
export const SEED_BOXES = [
  { id: "b1", folderId: "fld-ctr", type: "CTO", code: "CTO-101", status: "EXECUCAO", freePorts: 3 },
  { id: "b2", folderId: "fld-nrt", type: "CEO", code: "CEO-201", status: "PROJETO", freePorts: 0 },
];
export const SEED_CABLES = [
  { id: "c1", folderId: "fld-ctr", code: "CABO-48FO", status: "EXECUCAO", meters: 340 },
  { id: "c2", folderId: "fld-nrt", code: "CABO-24FO", status: "PROJETO", meters: 520 },
];
