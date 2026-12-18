<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useSchemaStore } from '../stores/schemaStore';
import { samplePresets } from '../presets/sampleData';
import OptimizationSettings from '../components/OptimizationSettings.vue';
import TableEditorModal from '../components/TableEditorModal.vue';
import {
  Code2,
  UploadCloud,
  FileJson,
  Sparkles,
  ArrowRight,
  Eye,
  Edit3,
  Trash2,
  Plus,
  AlertTriangle,
  Key,
  Link2,
  Sliders,
  CheckCircle2,
  Table as TableIcon,
  Layers,
  Save,
  RotateCcw,
  RefreshCw,
  HardDrive,
  Download,
  Upload,
} from 'lucide-vue-next';

const router = useRouter();
const schemaStore = useSchemaStore();

const showSettings = ref(false);
const editingTableId = ref<string | null>(null);
const isModalOpen = ref(false);
const previewDataTab = ref<string | null>(null);

const fileInputRef = ref<HTMLInputElement | null>(null);
const progressImportInputRef = ref<HTMLInputElement | null>(null);
const isDraggingFile = ref(false);
const uploadedFileName = ref<string | null>(null);

const openTableEditor = (tableId: string) => {
  editingTableId.value = tableId;
  isModalOpen.value = true;
};

const handleAddNewTable = () => {
  const newTableId = crypto.randomUUID();
  schemaStore.addTable({
    id: newTableId,
    name: `tabel_baru_${schemaStore.tables.length + 1}`,
    columns: [
      {
        id: crypto.randomUUID(),
        name: 'id',
        dataType: 'BIGINT',
        isNullable: false,
        isPrimaryKey: true,
        isAutoIncrement: true,
        isUnique: true,
        isIndex: true,
      },
      {
        id: crypto.randomUUID(),
        name: 'nama',
        dataType: 'VARCHAR',
        lengthOrPrecision: '255',
        isNullable: false,
        isPrimaryKey: false,
        isAutoIncrement: false,
        isUnique: false,
        isIndex: false,
      },
    ],
    rows: [],
    position: { x: 100, y: 100 },
  });
  openTableEditor(newTableId);
};

const handleJsonInput = (e: Event) => {
  const target = e.target as HTMLTextAreaElement;
  schemaStore.setJson(target.value);
};

const handleFormatJson = () => {
  try {
    const parsed = JSON.parse(schemaStore.rawJsonText);
    schemaStore.setJson(JSON.stringify(parsed, null, 2));
  } catch (err: any) {
    schemaStore.parseError = 'Gagal merapikan JSON: format tidak valid';
  }
};

const triggerFileUpload = () => {
  fileInputRef.value?.click();
};

const processUploadedFile = (file: File) => {
  uploadedFileName.value = file.name;
  const reader = new FileReader();
  reader.onload = (event) => {
    const text = event.target?.result as string;
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed._format === 'schemacraft-progress') {
        schemaStore.importProgressBundle(text);
        return;
      }
    } catch {
      // Let setJson handle invalid JSON errors normally
    }
    schemaStore.setJson(text);
  };
  reader.readAsText(file);
};

const handleFileUpload = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  processUploadedFile(file);
  input.value = '';
};

const handleFileDrop = (e: DragEvent) => {
  isDraggingFile.value = false;
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  processUploadedFile(file);
};

const handleManualSaveSnapshot = () => {
  schemaStore.saveBackupSnapshot('Disimpan Pengguna');
};

const handleRestoreBackup = () => {
  if (confirm('Apakah kamu yakin ingin memulihkan progress modifikasi dari cadangan sebelumnya? Perubahan saat ini akan digantikan.')) {
    schemaStore.restoreBackupSnapshot();
  }
};

const handleResetToDefault = () => {
  if (confirm('Reset skema ke template awal? Cadangan sesi kamu saat ini akan otomatis disimpan sehingga bisa dipulihkan kembali.')) {
    schemaStore.clearAndReset();
  }
};

const handleExportProgress = () => {
  const jsonContent = schemaStore.exportProgressBundle();
  const datePart = new Date().toISOString().slice(0, 10);
  const safeName = (schemaStore.rootTableName || 'project').replace(/[^a-z0-9_-]/gi, '_');
  const filename = `schemacraft-progress-${safeName}-${datePart}.json`;

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  schemaStore.showNotification(`File progress "${filename}" berhasil diunduh untuk dipindah ke perangkat lain.`);
};

const triggerImportProgress = () => {
  progressImportInputRef.value?.click();
};

const handleImportProgressFile = (e: Event) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    const text = event.target?.result as string;
    schemaStore.importProgressBundle(text);
  };
  reader.readAsText(file);
  input.value = '';
};
</script>

<template>
  <div class="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
    <!-- Top Hero Banner + Prominent Full-Width Upload JSON Section -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 border border-slate-800 p-6 sm:p-8 shadow-2xl">
      <div class="relative z-10 space-y-5">
        <!-- Hero Info -->
        <div class="max-w-3xl">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs font-semibold mb-3">
            <Sparkles class="w-3.5 h-3.5 text-cyan-400" />
            <span>Intelligent Schema Inference & Persistent Studio</span>
          </div>
          <h1 class="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-snug">
            Database Designer & Builder <span class="bg-gradient-to-r from-cyan-400 via-indigo-300 to-purple-400 bg-clip-text text-transparent">MySQL & PostgreSQL</span>
          </h1>
          <p class="text-sm text-slate-300 mt-2 leading-relaxed">
            Ubah data mentah JSON menjadi skema database relasional berkualitas tinggi. Modifikasi struktur tabel secara visual, aman tersimpan di LocalStorage.
          </p>
        </div>

        <!-- Full-Width Prominent Upload JSON Card / Dropzone -->
        <div class="w-full">
          <input
            ref="fileInputRef"
            type="file"
            accept=".json,application/json"
            @change="handleFileUpload"
            class="hidden"
          />
          <div
            @click="triggerFileUpload"
            @dragover.prevent="isDraggingFile = true"
            @dragleave.prevent="isDraggingFile = false"
            @drop.prevent="handleFileDrop"
            role="button"
            tabindex="0"
            @keydown.enter.prevent="triggerFileUpload"
            @keydown.space.prevent="triggerFileUpload"
            :class="[
              'group relative w-full rounded-2xl border-2 border-dashed p-5 sm:px-6 sm:py-5 transition-all cursor-pointer select-none flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left shadow-xl',
              isDraggingFile
                ? 'border-amber-400 bg-amber-500/15 scale-[1.005] shadow-amber-500/25'
                : 'border-amber-400/60 bg-slate-950/80 hover:bg-slate-900/95 hover:border-amber-400 shadow-amber-500/10'
            ]"
          >
            <div class="flex flex-col sm:flex-row items-center gap-4">
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-400 via-orange-400 to-rose-400 p-0.5 shadow-lg shadow-amber-500/25 group-hover:scale-105 transition shrink-0">
                <div class="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                  <UploadCloud class="w-6 h-6 text-amber-400" />
                </div>
              </div>

              <div>
                <div class="flex items-center justify-center sm:justify-start gap-2">
                  <h2 class="text-sm sm:text-base font-extrabold text-white tracking-tight">
                    Upload File JSON
                  </h2>
                  <span class="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    .JSON
                  </span>
                  <span v-if="uploadedFileName" class="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono">
                    <FileJson class="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span class="truncate max-w-[220px]">{{ uploadedFileName }}</span>
                  </span>
                </div>

                <p class="text-xs text-slate-300 mt-1">
                  Klik atau seret & lepas file JSON ke area ini untuk konversi struktur tabel secara otomatis
                </p>

                <div v-if="uploadedFileName" class="mt-2 sm:hidden inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono">
                  <FileJson class="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span class="truncate max-w-[220px]">{{ uploadedFileName }}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              @click.stop="triggerFileUpload"
              class="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-amber-500/25 transition cursor-pointer"
            >
              <UploadCloud class="w-4 h-4" />
              <span>Pilih File .JSON Sekarang</span>
            </button>
          </div>
        </div>

        <!-- Quick Action Buttons (Full-width stacked on mobile, side-by-side on sm+) -->
        <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            @click="showSettings = !showSettings"
            :class="[
              'w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 rounded-xl text-xs font-semibold transition border cursor-pointer',
              showSettings
                ? 'bg-indigo-600/30 text-indigo-200 border-indigo-500/40'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
            ]"
          >
            <Sliders class="w-3.5 h-3.5 text-indigo-400" />
            <span>{{ showSettings ? 'Sembunyikan Pengaturan' : 'Aturan Optimasi & Normalisasi' }}</span>
          </button>

          <router-link
            to="/erd"
            class="w-full sm:w-auto flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold transition"
          >
            <Eye class="w-3.5 h-3.5 text-cyan-400" />
            <span>Lihat Visual ERD</span>
          </router-link>

          <router-link
            to="/sql"
            class="w-full sm:w-auto sm:ml-auto flex items-center justify-center gap-1.5 px-5 py-2.5 sm:py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-600 hover:to-cyan-600 text-white text-xs font-bold shadow-lg shadow-indigo-500/25 transition"
          >
            <span>Generate SQL Script</span>
            <ArrowRight class="w-4 h-4" />
          </router-link>
        </div>
      </div>
    </div>

    <!-- Persistent Storage & Recovery Bar -->
    <div class="bg-slate-900/90 border border-slate-800/90 rounded-2xl p-3.5 shadow-lg flex flex-wrap items-center justify-between gap-3 text-xs">
      <div class="flex items-center gap-2.5">
        <div class="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
          <HardDrive class="w-3.5 h-3.5" />
        </div>
        <div>
          <div class="flex items-center gap-2">
            <span class="font-bold text-slate-200">LocalStorage Persistence</span>
            <span v-if="schemaStore.hasManualModifications" class="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold">
              Modifikasi Manual Aktif
            </span>
          </div>
          <p class="text-[11px] text-slate-400">
            Perubahan kamu tersimpan otomatis di browser
            <span v-if="schemaStore.lastSavedAt" class="text-slate-300 font-mono">• Terakhir: {{ schemaStore.formattedLastSaved }}</span>
          </p>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <input
          ref="progressImportInputRef"
          type="file"
          accept=".json,application/json"
          @change="handleImportProgressFile"
          class="hidden"
        />

        <button
          type="button"
          @click="handleExportProgress"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-semibold transition cursor-pointer"
          title="Unduh file progress (.json) untuk melanjutkan pekerjaan di perangkat lain"
        >
          <Download class="w-3.5 h-3.5 text-cyan-400" />
          <span>Ekspor Progress</span>
        </button>

        <button
          type="button"
          @click="triggerImportProgress"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-semibold transition cursor-pointer"
          title="Muat file progress (.json) dari perangkat lain"
        >
          <Upload class="w-3.5 h-3.5 text-emerald-400" />
          <span>Impor Progress</span>
        </button>

        <div class="hidden sm:block w-px h-5 bg-slate-800 mx-0.5"></div>

        <button
          type="button"
          @click="handleManualSaveSnapshot"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition cursor-pointer border border-slate-700"
          title="Simpan cadangan snapshot struktur saat ini"
        >
          <Save class="w-3.5 h-3.5 text-indigo-400" />
          <span>Simpan Cadangan</span>
        </button>

        <button
          v-if="schemaStore.hasBackupAvailable"
          type="button"
          @click="handleRestoreBackup"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 font-semibold transition cursor-pointer"
          title="Pulihkan progress struktur tabel yang tersimpan sebelumnya"
        >
          <RotateCcw class="w-3.5 h-3.5 text-amber-400" />
          <span>Pulihkan Progress</span>
        </button>

        <button
          type="button"
          @click="handleResetToDefault"
          class="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
          title="Reset ke template awal (cadangan otomatis disimpan)"
        >
          <RefreshCw class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- Optimization Panel (Collapsible) -->
    <div v-show="showSettings" class="transition-all duration-200">
      <OptimizationSettings />
    </div>

    <!-- Main Workspace Split: JSON Input (Left) & Table Review (Right) -->
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- LEFT: JSON Input & Presets (5 Cols) -->
      <div class="lg:col-span-5 space-y-4">
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col h-full">
          <!-- Header & Presets -->
          <div class="flex items-center justify-between pb-3 border-b border-slate-800">
            <div class="flex items-center gap-2">
              <FileJson class="w-4 h-4 text-amber-400" />
              <span class="text-xs font-bold uppercase tracking-wider text-slate-300">Input Data JSON</span>
            </div>

            <!-- Presets Dropdown -->
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] text-slate-400">Preset:</span>
              <select
                @change="(e) => schemaStore.loadPreset((e.target as HTMLSelectElement).value)"
                class="bg-slate-950 border border-slate-700/80 rounded-lg px-2 py-1 text-xs text-slate-200 font-medium focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option v-for="p in samplePresets" :key="p.id" :value="p.id">
                  {{ p.name }}
                </option>
              </select>
            </div>
          </div>

          <!-- Root Table Name specifier -->
          <div class="py-2.5 flex items-center gap-2">
            <span class="text-[11px] text-slate-400 font-medium">Tabel Utama:</span>
            <input
              type="text"
              v-model="schemaStore.rootTableName"
              @change="schemaStore.runConversion"
              placeholder="orders"
              class="bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1 text-xs text-slate-200 font-mono w-36 focus:outline-none focus:border-indigo-500"
            />
            <span class="text-[10px] text-slate-500 italic">(nama dasar entitas)</span>
          </div>

          <!-- JSON Error Warning -->
          <div
            v-if="schemaStore.parseError"
            class="mb-3 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2"
          >
            <AlertTriangle class="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div class="flex-1 font-mono text-[11px]">
              {{ schemaStore.parseError }}
            </div>
          </div>

          <!-- Codearea -->
          <div class="relative flex-1 min-h-[380px] bg-slate-950 rounded-xl border border-slate-800 p-3 overflow-hidden flex flex-col">
            <textarea
              :value="schemaStore.rawJsonText"
              @input="handleJsonInput"
              placeholder="Paste JSON kamu di sini..."
              class="w-full flex-1 bg-transparent text-slate-200 font-mono text-xs leading-relaxed resize-none focus:outline-none"
              spellcheck="false"
            ></textarea>
          </div>

          <!-- Action bar under JSON -->
          <div class="flex items-center justify-between pt-3 border-t border-slate-800 mt-3 text-xs">
            <button
              type="button"
              @click="handleFormatJson"
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Format & Rapikan indentasi JSON"
            >
              <Code2 class="w-3.5 h-3.5 text-indigo-400" />
              <span>Rapikan</span>
            </button>

            <button
              type="button"
              @click="schemaStore.runConversion"
              class="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition cursor-pointer shadow-sm"
              title="Parse ulang JSON dan regenerasi tabel"
            >
              Parse Ulang
            </button>
          </div>
        </div>
      </div>

      <!-- RIGHT: Table Review & Schema Inspector (7 Cols) -->
      <div class="lg:col-span-7 space-y-4">
        <div class="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col h-full">
          <!-- Section Title -->
          <div class="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
            <div class="flex items-center gap-2">
              <Layers class="w-4 h-4 text-indigo-400" />
              <div>
                <div class="flex items-center gap-2">
                  <h2 class="text-sm font-bold text-white">Review Struktur Tabel</h2>
                  <span v-if="schemaStore.hasManualModifications" class="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-semibold border border-emerald-500/30">
                    Tersimpan
                  </span>
                </div>
                <p class="text-[11px] text-slate-400">Semua perubahan kolom dan relasi tersimpan otomatis</p>
              </div>
            </div>

            <button
              type="button"
              @click="handleAddNewTable"
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 border border-indigo-500/40 text-indigo-200 text-xs font-semibold transition cursor-pointer"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>Tambah Tabel</span>
            </button>
          </div>

          <!-- Empty state -->
          <div
            v-if="schemaStore.tables.length === 0"
            class="text-center py-16 bg-slate-950/60 rounded-xl border border-dashed border-slate-800 text-slate-400 text-xs"
          >
            Masukkan JSON di sebelah kiri untuk menghasilkan struktur tabel.
          </div>

          <!-- Table Review Cards List -->
          <div v-else class="space-y-3.5 max-h-[620px] overflow-y-auto pr-1">
            <div
              v-for="table in schemaStore.tables"
              :key="table.id"
              class="bg-slate-950/70 border border-slate-800 hover:border-slate-700/80 rounded-xl p-4 transition shadow-md"
            >
              <!-- Card Header -->
              <div class="flex items-center justify-between pb-3 border-b border-slate-800/80">
                <div class="flex items-center gap-2.5">
                  <div class="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center text-cyan-400">
                    <TableIcon class="w-4 h-4" />
                  </div>
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-bold text-white text-sm font-mono">{{ table.name }}</span>
                      <span class="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-mono border border-indigo-500/30">
                        {{ table.columns.length }} kolom
                      </span>
                      <span v-if="table.rows.length > 0" class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono border border-emerald-500/30">
                        {{ table.rows.length }} data baris
                      </span>
                    </div>
                    <p v-if="table.comment" class="text-[11px] text-slate-400 mt-0.5">{{ table.comment }}</p>
                  </div>
                </div>

                <!-- Actions -->
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    @click="previewDataTab = previewDataTab === table.id ? null : table.id"
                    :class="[
                      'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer border',
                      previewDataTab === table.id
                        ? 'bg-slate-800 border-slate-600 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                    ]"
                    title="Lihat sampel baris data"
                  >
                    <Eye class="w-3.5 h-3.5 text-cyan-400" />
                    <span>Data</span>
                  </button>

                  <button
                    type="button"
                    @click="openTableEditor(table.id)"
                    class="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                    title="Edit nama tabel, tambah/hapus kolom, atur kunci"
                  >
                    <Edit3 class="w-3.5 h-3.5" />
                    <span>Edit Struktur</span>
                  </button>

                  <button
                    type="button"
                    @click="schemaStore.deleteTable(table.id)"
                    class="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition cursor-pointer"
                    title="Hapus tabel ini"
                  >
                    <Trash2 class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <!-- Columns Quick Chips -->
              <div class="py-3 flex flex-wrap gap-1.5">
                <div
                  v-for="col in table.columns"
                  :key="col.id"
                  :class="[
                    'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono border',
                    col.isPrimaryKey
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-300'
                      : col.foreignKey
                      ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-300'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  ]"
                >
                  <Key v-if="col.isPrimaryKey" class="w-3 h-3 text-amber-400" />
                  <Link2 v-else-if="col.foreignKey" class="w-3 h-3 text-cyan-400" />

                  <span class="font-medium">{{ col.name }}</span>
                  <span class="text-[10px] text-slate-500">
                    {{ col.dataType }}{{ col.lengthOrPrecision ? `(${col.lengthOrPrecision})` : '' }}
                  </span>
                  <span v-if="!col.isNullable && !col.isPrimaryKey" class="text-[9px] text-rose-400 font-bold">*</span>
                </div>
              </div>

              <!-- Sample Data Preview Accordion -->
              <div v-if="previewDataTab === table.id" class="mt-2 pt-3 border-t border-slate-800">
                <div class="text-[11px] font-semibold text-slate-400 mb-1.5 flex items-center justify-between">
                  <span>Pratinjau Nilai Sampel ({{ table.rows.length }} baris)</span>
                </div>

                <div class="overflow-x-auto max-h-48 bg-slate-950 rounded-lg border border-slate-800">
                  <table class="w-full text-[11px] font-mono text-left text-slate-300 divide-y divide-slate-800">
                    <thead class="bg-slate-900 text-slate-400 text-[10px]">
                      <tr>
                        <th v-for="c in table.columns" :key="c.id" class="px-3 py-1.5 font-semibold">
                          {{ c.name }}
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-900">
                      <tr v-for="(row, rIdx) in table.rows.slice(0, 5)" :key="rIdx" class="hover:bg-slate-900/50">
                        <td v-for="c in table.columns" :key="c.id" class="px-3 py-1 truncate max-w-xs">
                          {{ row[c.name] !== undefined && row[c.name] !== null ? (typeof row[c.name] === 'object' ? JSON.stringify(row[c.name]) : String(row[c.name])) : 'NULL' }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom Summary & Proceed CTA -->
          <div class="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div class="flex items-center gap-2">
              <CheckCircle2 class="w-4 h-4 text-emerald-400" />
              <span>Struktur tersimpan dan siap diekspor</span>
            </div>

            <router-link
              to="/sql"
              class="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold transition shadow-md shadow-indigo-600/30"
            >
              <span>Lanjut ke Generate SQL</span>
              <ArrowRight class="w-3.5 h-3.5" />
            </router-link>
          </div>
        </div>
      </div>
    </div>

    <!-- Table Editor Modal -->
    <TableEditorModal
      :table-id="editingTableId"
      :is-open="isModalOpen"
      @close="isModalOpen = false"
    />
  </div>
</template>
