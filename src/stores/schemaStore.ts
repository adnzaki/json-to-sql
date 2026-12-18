import { defineStore } from 'pinia';
import { samplePresets } from '../presets/sampleData';
import type {
  ColumnDefinition,
  ForeignKeyRelation,
  OptimizationOptions,
  SqlDialect,
  SqlGeneratorOptions,
  TableDefinition,
} from '../types/schema';
import {
  generateDbml,
  generatePrismaSchema,
  generateTypeScriptInterfaces,
} from '../utils/extraExporters';
import { normalizeJsonToSchema } from '../utils/normalizer';
import { generateSqlScript } from '../utils/sqlGenerator';

const initialDefaultPreset = samplePresets[0];

const STORAGE_CURRENT_KEY = 'schemacraft_current_state_v1';
const STORAGE_BACKUP_KEY = 'schemacraft_backup_snapshot_v1';

export const useSchemaStore = defineStore('schema', {
  state: () => ({
    rawJsonText: JSON.stringify(initialDefaultPreset.data, null, 2),
    rootTableName: 'orders',
    parseError: null as string | null,
    isAnalyzing: false,

    optimizationOptions: {
      normalizationLevel: '3nf_relational' as const,
      idStrategy: 'bigint_auto' as const,
      caseConvention: 'snake_case' as const,
      pluralizeTableNames: false,
      addTimestamps: true,
      addSoftDelete: false,
      autoIndexForeignKeys: true,
      detectEnums: true,
      optimizeVarcharLength: true,
      stringThresholdForText: 255,
    } as OptimizationOptions,

    sqlOptions: {
      dialect: 'mysql' as SqlDialect,
      includeData: true,
      includeDropTable: true,
      includeCreateDatabase: true,
      databaseName: 'app_production_db',
      includeForeignKeys: true,
      includeIndexes: true,
      includeComments: true,
      useTransactions: true,
      batchInsertSize: 50,
      postgresIdentityStyle: 'identity' as const,
      mysqlEngine: 'InnoDB' as const,
      mysqlCharset: 'utf8mb4',
    } as SqlGeneratorOptions,

    tables: [] as TableDefinition[],
    relations: [] as ForeignKeyRelation[],
    activeTableId: null as string | null,

    // Persistence & Recovery State
    lastSavedAt: null as string | null,
    hasManualModifications: false,
    hasBackupAvailable: false,
    autoSaveStatus: 'saved' as 'saved' | 'saving' | 'idle',
    notificationMessage: null as string | null,
    notificationType: 'success' as 'success' | 'error',
  }),

  getters: {
    generatedSql(state): string {
      return generateSqlScript(state.tables, state.relations, state.sqlOptions);
    },

    dbmlCode(state): string {
      return generateDbml(state.tables, state.relations);
    },

    prismaCode(state): string {
      const provider = state.sqlOptions.dialect === 'postgres' ? 'postgresql' : 'mysql';
      return generatePrismaSchema(state.tables, state.relations, provider);
    },

    tsInterfacesCode(state): string {
      return generateTypeScriptInterfaces(state.tables);
    },

    activeTable(state): TableDefinition | undefined {
      return state.tables.find((t) => t.id === state.activeTableId) || state.tables[0];
    },

    stats(state) {
      const totalColumns = state.tables.reduce((acc, t) => acc + t.columns.length, 0);
      const totalRows = state.tables.reduce((acc, t) => acc + (t.rows?.length || 0), 0);
      return {
        tableCount: state.tables.length,
        columnCount: totalColumns,
        relationCount: state.relations.length,
        rowCount: totalRows,
      };
    },

    formattedLastSaved(state): string {
      if (!state.lastSavedAt) return '';
      try {
        const d = new Date(state.lastSavedAt);
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      } catch {
        return '';
      }
    },
  },

  actions: {
    init() {
      // Check backup availability in localStorage
      this.checkBackupAvailable();

      // Attempt to restore saved state from LocalStorage
      const restored = this.loadFromStorage();
      if (!restored) {
        // If no saved state exists, run initial default conversion
        this.runConversion();
      }
    },

    saveToStorage() {
      try {
        this.autoSaveStatus = 'saving';
        const payload = {
          rawJsonText: this.rawJsonText,
          rootTableName: this.rootTableName,
          optimizationOptions: this.optimizationOptions,
          sqlOptions: this.sqlOptions,
          tables: this.tables,
          relations: this.relations,
          activeTableId: this.activeTableId,
          hasManualModifications: this.hasManualModifications,
          lastSavedAt: new Date().toISOString(),
        };
        localStorage.setItem(STORAGE_CURRENT_KEY, JSON.stringify(payload));
        this.lastSavedAt = payload.lastSavedAt;
        this.autoSaveStatus = 'saved';
      } catch (e) {
        console.warn('LocalStorage save failed:', e);
        this.autoSaveStatus = 'idle';
      }
    },

    loadFromStorage(): boolean {
      try {
        const raw = localStorage.getItem(STORAGE_CURRENT_KEY);
        if (!raw) return false;

        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.tables) || data.tables.length === 0) {
          return false;
        }

        this.rawJsonText = data.rawJsonText || this.rawJsonText;
        this.rootTableName = data.rootTableName || this.rootTableName;
        if (data.optimizationOptions) this.optimizationOptions = { ...this.optimizationOptions, ...data.optimizationOptions };
        if (data.sqlOptions) this.sqlOptions = { ...this.sqlOptions, ...data.sqlOptions };
        this.tables = data.tables;
        this.relations = data.relations || [];
        this.activeTableId = data.activeTableId || (this.tables[0]?.id ?? null);
        this.hasManualModifications = !!data.hasManualModifications;
        this.lastSavedAt = data.lastSavedAt || null;

        this.showNotification('Progress modifikasi terakhir berhasil dipulihkan dari penyimpanan lokal.');
        return true;
      } catch (e) {
        console.warn('LocalStorage load failed:', e);
        return false;
      }
    },

    saveBackupSnapshot(reason: string = 'Snapshot Manual') {
      try {
        const payload = {
          rawJsonText: this.rawJsonText,
          rootTableName: this.rootTableName,
          optimizationOptions: this.optimizationOptions,
          sqlOptions: this.sqlOptions,
          tables: this.tables,
          relations: this.relations,
          activeTableId: this.activeTableId,
          hasManualModifications: this.hasManualModifications,
          savedAt: new Date().toISOString(),
          reason,
        };
        localStorage.setItem(STORAGE_BACKUP_KEY, JSON.stringify(payload));
        this.hasBackupAvailable = true;
        this.showNotification(`Cadangan progress tersimpan (${reason}).`);
      } catch (e) {
        console.warn('Failed to save backup snapshot:', e);
      }
    },

    restoreBackupSnapshot(): boolean {
      try {
        const raw = localStorage.getItem(STORAGE_BACKUP_KEY);
        if (!raw) {
          this.showNotification('Tidak ada data cadangan yang ditemukan.');
          return false;
        }

        const data = JSON.parse(raw);
        if (!data || !Array.isArray(data.tables)) {
          this.showNotification('Format data cadangan tidak valid.');
          return false;
        }

        this.rawJsonText = data.rawJsonText || this.rawJsonText;
        this.rootTableName = data.rootTableName || this.rootTableName;
        if (data.optimizationOptions) this.optimizationOptions = { ...this.optimizationOptions, ...data.optimizationOptions };
        if (data.sqlOptions) this.sqlOptions = { ...this.sqlOptions, ...data.sqlOptions };
        this.tables = data.tables;
        this.relations = data.relations || [];
        this.activeTableId = data.activeTableId || (this.tables[0]?.id ?? null);
        this.hasManualModifications = true;
        this.lastSavedAt = new Date().toISOString();

        this.saveToStorage();
        this.showNotification(`Progress berhasil dipulihkan dari cadangan (${data.reason || 'Sesi Sebelumnya'}).`);
        return true;
      } catch (e) {
        console.warn('Failed to restore backup snapshot:', e);
        return false;
      }
    },

    checkBackupAvailable() {
      try {
        const raw = localStorage.getItem(STORAGE_BACKUP_KEY);
        this.hasBackupAvailable = !!raw;
      } catch {
        this.hasBackupAvailable = false;
      }
    },

    clearAndReset() {
      // Save current as backup before resetting
      if (this.tables.length > 0) {
        this.saveBackupSnapshot('Sebelum Reset ke Awal');
      }

      try {
        localStorage.removeItem(STORAGE_CURRENT_KEY);
      } catch {}

      this.hasManualModifications = false;
      this.rawJsonText = JSON.stringify(initialDefaultPreset.data, null, 2);
      this.rootTableName = 'orders';
      this.runConversion();
      this.showNotification('Aplikasi telah direset ke template bawaan. Cadangan disimpan.');
    },

    showNotification(msg: string, type: 'success' | 'error' = 'success') {
      this.notificationMessage = msg;
      this.notificationType = type;
      setTimeout(() => {
        if (this.notificationMessage === msg) {
          this.notificationMessage = null;
        }
      }, 4500);
    },

    exportProgressBundle(): string {
      const bundle = {
        _format: 'schemacraft-progress',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          rawJsonText: this.rawJsonText,
          rootTableName: this.rootTableName,
          optimizationOptions: this.optimizationOptions,
          sqlOptions: this.sqlOptions,
          tables: this.tables,
          relations: this.relations,
          activeTableId: this.activeTableId,
          hasManualModifications: this.hasManualModifications,
        },
      };
      return JSON.stringify(bundle, null, 2);
    },

    importProgressBundle(rawText: string): { ok: boolean; error?: string } {
      try {
        const parsed = JSON.parse(rawText);
        if (!parsed || typeof parsed !== 'object') {
          const error = 'File progress tidak valid (bukan format JSON object).';
          this.showNotification(error, 'error');
          return { ok: false, error };
        }

        const payload =
          parsed._format === 'schemacraft-progress' && parsed.data
            ? parsed.data
            : Array.isArray(parsed.tables) && parsed.optimizationOptions && parsed.sqlOptions
              ? parsed
              : null;

        if (!payload || !Array.isArray(payload.tables)) {
          const error =
            'File ini bukan file progress SchemaCraft. Gunakan tombol Upload File JSON di atas untuk data JSON biasa.';
          this.showNotification(error, 'error');
          return { ok: false, error };
        }

        // Auto-backup current progress if user already had edits
        if (this.hasManualModifications && this.tables.length > 0) {
          this.saveBackupSnapshot('Sebelum Impor Progress');
        }

        this.rawJsonText = typeof payload.rawJsonText === 'string' ? payload.rawJsonText : this.rawJsonText;
        this.rootTableName = typeof payload.rootTableName === 'string' ? payload.rootTableName : this.rootTableName;
        if (payload.optimizationOptions) {
          this.optimizationOptions = { ...this.optimizationOptions, ...payload.optimizationOptions };
        }
        if (payload.sqlOptions) {
          this.sqlOptions = { ...this.sqlOptions, ...payload.sqlOptions };
        }
        this.tables = payload.tables;
        this.relations = Array.isArray(payload.relations) ? payload.relations : [];
        this.activeTableId = payload.activeTableId || (this.tables[0]?.id ?? null);
        this.hasManualModifications = payload.hasManualModifications ?? true;
        this.parseError = null;

        this.saveToStorage();
        this.showNotification(
          `Progress berhasil diimpor (${this.tables.length} tabel, ${this.relations.length} relasi). Siap dilanjutkan!`,
          'success'
        );
        return { ok: true };
      } catch (err: any) {
        const error = `Gagal membaca file progress: ${err.message || 'JSON tidak valid'}`;
        this.showNotification(error, 'error');
        return { ok: false, error };
      }
    },

    setJson(text: string) {
      this.rawJsonText = text;
      this.validateAndConvert();
    },

    loadPreset(presetId: string) {
      // Save backup snapshot before switching preset if user had manual edits
      if (this.hasManualModifications && this.tables.length > 0) {
        this.saveBackupSnapshot('Sebelum Ganti Preset');
      }

      const preset = samplePresets.find((p) => p.id === presetId);
      if (preset) {
        this.hasManualModifications = false;
        this.rawJsonText = JSON.stringify(preset.data, null, 2);
        this.rootTableName = preset.id === 'ecommerce_order' ? 'orders' : preset.id === 'blog_and_comments' ? 'posts' : preset.id === 'saas_tenants' ? 'tenants' : 'devices';
        this.runConversion();
      }
    },

    setDialect(dialect: SqlDialect) {
      this.sqlOptions.dialect = dialect;
      this.saveToStorage();
    },

    validateAndConvert() {
      this.parseError = null;
      try {
        const parsed = JSON.parse(this.rawJsonText);
        if (typeof parsed !== 'object' || parsed === null) {
          throw new Error('JSON harus berupa Object atau Array of Objects.');
        }
        this.runConversion();
      } catch (err: any) {
        this.parseError = err.message || 'Format JSON tidak valid.';
      }
    },

    runConversion() {
      // If user had manual modifications, backup before overwriting!
      if (this.hasManualModifications && this.tables.length > 0) {
        this.saveBackupSnapshot('Sebelum Parse Ulang');
      }

      try {
        this.isAnalyzing = true;
        this.parseError = null;
        const parsed = JSON.parse(this.rawJsonText);

        const result = normalizeJsonToSchema(
          parsed,
          this.rootTableName || 'items',
          this.optimizationOptions,
          this.sqlOptions.dialect
        );

        this.tables = result.tables;
        this.relations = result.relations;
        this.hasManualModifications = false;

        if (this.tables.length > 0 && !this.activeTableId) {
          this.activeTableId = this.tables[0].id;
        }

        this.saveToStorage();
      } catch (err: any) {
        this.parseError = `Gagal memproses JSON: ${err.message}`;
      } finally {
        this.isAnalyzing = false;
      }
    },

    updateTable(tableId: string, updates: Partial<TableDefinition>) {
      const idx = this.tables.findIndex((t) => t.id === tableId);
      if (idx !== -1) {
        this.tables[idx] = { ...this.tables[idx], ...updates };
        this.hasManualModifications = true;
        this.saveToStorage();
      }
    },

    deleteTable(tableId: string) {
      const tableToDelete = this.tables.find((t) => t.id === tableId);
      if (!tableToDelete) return;

      // Remove any relations involving this table
      this.relations = this.relations.filter(
        (r) => r.fromTable !== tableToDelete.name && r.toTable !== tableToDelete.name
      );

      this.tables = this.tables.filter((t) => t.id !== tableId);
      if (this.activeTableId === tableId) {
        this.activeTableId = this.tables[0]?.id || null;
      }
      this.hasManualModifications = true;
      this.saveToStorage();
    },

    addTable(newTable: TableDefinition) {
      this.tables.push(newTable);
      this.activeTableId = newTable.id;
      this.hasManualModifications = true;
      this.saveToStorage();
    },

    updateColumn(tableId: string, columnId: string, updates: Partial<ColumnDefinition>) {
      const table = this.tables.find((t) => t.id === tableId);
      if (!table) return;

      const colIdx = table.columns.findIndex((c) => c.id === columnId);
      if (colIdx !== -1) {
        table.columns[colIdx] = { ...table.columns[colIdx], ...updates };
        this.hasManualModifications = true;
        this.saveToStorage();
      }
    },

    addColumn(tableId: string, column: ColumnDefinition) {
      const table = this.tables.find((t) => t.id === tableId);
      if (table) {
        table.columns.push(column);
        this.hasManualModifications = true;
        this.saveToStorage();
      }
    },

    deleteColumn(tableId: string, columnId: string) {
      const table = this.tables.find((t) => t.id === tableId);
      if (!table) return;

      const col = table.columns.find((c) => c.id === columnId);
      if (col) {
        this.relations = this.relations.filter(
          (r) =>
            !(
              (r.fromTable === table.name && r.fromColumn === col.name) ||
              (r.toTable === table.name && r.toColumn === col.name)
            )
        );
      }

      table.columns = table.columns.filter((c) => c.id !== columnId);
      this.hasManualModifications = true;
      this.saveToStorage();
    },

    addRelation(relation: ForeignKeyRelation) {
      this.relations.push(relation);
      this.hasManualModifications = true;
      this.saveToStorage();
    },

    deleteRelation(relationId: string) {
      this.relations = this.relations.filter((r) => r.id !== relationId);
      this.hasManualModifications = true;
      this.saveToStorage();
    },

    updatePosition(tableId: string, x: number, y: number) {
      const table = this.tables.find((t) => t.id === tableId);
      if (table) {
        table.position = { x, y };
        this.saveToStorage();
      }
    },

    toggleIncludeData() {
      this.sqlOptions.includeData = !this.sqlOptions.includeData;
      this.saveToStorage();
    },
  },
});
