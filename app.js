(function () {
  'use strict';

  const STORAGE_KEY = 'telu_ktm_reports_v1';

  const STATUS_META = {
    lost: { label: 'Hilang', badgeClass: 'status-lost' },
    found: { label: 'Ditemukan', badgeClass: 'status-found' },
    returned: { label: 'Dikembalikan', badgeClass: 'status-returned' }
  };

  const state = {
    reports: [],
    searchQuery: '',
    statusFilter: 'all',
    facultyFilter: 'all',
    locationFilter: 'all',
    sortBy: 'newest',
    showMatchesOnly: false
  };

  // DOM References
  const el = {
    searchInput: document.getElementById('searchInput'),
    clearSearchBtn: document.getElementById('clearSearchBtn'),
    heroSearchForm: document.getElementById('heroSearchForm'),
    reportsGrid: document.getElementById('reportsGrid'),
    emptyState: document.getElementById('emptyState'),
    resultCountText: document.getElementById('resultCountText'),
    facultyFilter: document.getElementById('facultyFilter'),
    locationFilter: document.getElementById('locationFilter'),
    sortFilter: document.getElementById('sortFilter'),
    statTotal: document.getElementById('statTotal'),
    statLost: document.getElementById('statLost'),
    statFound: document.getElementById('statFound'),
    statReturned: document.getElementById('statReturned'),
    matchBanner: document.getElementById('matchBanner'),
    matchBannerDesc: document.getElementById('matchBannerDesc'),
    btnViewMatches: document.getElementById('btnViewMatches'),
    reportModal: document.getElementById('reportModal'),
    reportForm: document.getElementById('reportForm'),
    reportModalTitle: document.getElementById('reportModalTitle'),
    reportModalSubtitle: document.getElementById('reportModalSubtitle'),
    inputStudentName: document.getElementById('inputStudentName'),
    inputNim: document.getElementById('inputNim'),
    inputFaculty: document.getElementById('inputFaculty'),
    inputProdi: document.getElementById('inputProdi'),
    inputLocation: document.getElementById('inputLocation'),
    customLocationGroup: document.getElementById('customLocationGroup'),
    inputCustomLocation: document.getElementById('inputCustomLocation'),
    inputDate: document.getElementById('inputDate'),
    inputDropoff: document.getElementById('inputDropoff'),
    dropoffGroup: document.getElementById('dropoffGroup'),
    labelLocation: document.getElementById('labelLocation'),
    labelDate: document.getElementById('labelDate'),
    inputNotes: document.getElementById('inputNotes'),
    inputReporterName: document.getElementById('inputReporterName'),
    inputContact: document.getElementById('inputContact'),
    detailModal: document.getElementById('detailModal'),
    detailBadges: document.getElementById('detailBadges'),
    detailModalTitle: document.getElementById('detailModalTitle'),
    detailModalBody: document.getElementById('detailModalBody'),
    actionModal: document.getElementById('actionModal'),
    actionForm: document.getElementById('actionForm'),
    actionModalTitle: document.getElementById('actionModalTitle'),
    actionModalSubtitle: document.getElementById('actionModalSubtitle'),
    actionReportId: document.getElementById('actionReportId'),
    actionType: document.getElementById('actionType'),
    actionActorLabel: document.getElementById('actionActorLabel'),
    actionActorName: document.getElementById('actionActorName'),
    actionContactGroup: document.getElementById('actionContactGroup'),
    actionContactLabel: document.getElementById('actionContactLabel'),
    actionContact: document.getElementById('actionContact'),
    actionVerifyGroup: document.getElementById('actionVerifyGroup'),
    actionVerifyNim: document.getElementById('actionVerifyNim'),
    actionNoteLabel: document.getElementById('actionNoteLabel'),
    actionLocationNote: document.getElementById('actionLocationNote'),
    actionSubmitBtn: document.getElementById('actionSubmitBtn'),
    submitReportBtn: document.getElementById('submitReportBtn'),
    toastContainer: document.getElementById('toastContainer'),
    btnMobileMenu: document.getElementById('btnMobileMenu'),
    navbarMenu: document.getElementById('navbarMenu'),
    statsModeTag: document.getElementById('statsModeTag'),
    footerStorageNote: document.getElementById('footerStorageNote'),
    btnResetDemo: document.getElementById('btnResetDemo')
  };

  let lastFocusedElement = null;
  let supabaseClient = null;
  let realtimeChannel = null;
  let isSupabaseEnabled = false;

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateId(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function formatDateTimeId(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getInitials(name) {
    const parts = String(name || 'TU').trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function mapRowToReport(row) {
    return {
      id: row.id,
      type: row.type,
      studentName: row.student_name,
      nim: row.nim,
      faculty: row.faculty,
      prodi: row.prodi,
      location: row.location,
      date: row.incident_date,
      dropoff: row.dropoff || '',
      notes: row.notes || '',
      reporterName: row.reporter_name,
      contact: row.contact,
      createdAt: row.created_at,
      history: Array.isArray(row.history) ? row.history : []
    };
  }

  function mapReportToRow(report) {
    return {
      id: report.id,
      type: report.type,
      student_name: report.studentName,
      nim: report.nim,
      faculty: report.faculty,
      prodi: report.prodi,
      location: report.location,
      incident_date: report.date,
      dropoff: report.dropoff || '',
      notes: report.notes || '',
      reporter_name: report.reporterName,
      contact: report.contact,
      created_at: report.createdAt,
      history: Array.isArray(report.history) ? report.history : []
    };
  }

  function setModeIndicator(mode) {
    if (!el.statsModeTag) return;
    el.statsModeTag.classList.remove('is-realtime', 'is-connecting', 'is-error');

    if (mode === 'realtime') {
      el.statsModeTag.textContent = '● Live Realtime';
      el.statsModeTag.classList.add('is-realtime');
      if (el.footerStorageNote) {
        el.footerStorageNote.textContent = 'Data tersinkronisasi realtime via Supabase Cloud';
      }
    } else if (mode === 'connecting') {
      el.statsModeTag.textContent = 'Menghubungkan...';
      el.statsModeTag.classList.add('is-connecting');
    } else if (mode === 'error') {
      el.statsModeTag.textContent = 'Koneksi Gagal (Lokal)';
      el.statsModeTag.classList.add('is-error');
      if (el.footerStorageNote) {
        el.footerStorageNote.textContent = 'Gagal terhubung ke Supabase, menampilkan penyimpanan lokal browser';
      }
    } else {
      el.statsModeTag.textContent = 'Live Local Data';
      if (el.footerStorageNote) {
        el.footerStorageNote.textContent = 'Data tersimpan secara lokal di browser Anda (LocalStorage)';
      }
    }
  }

  function initSupabaseClient() {
    const cfg = window.SUPABASE_CONFIG || {};
    const url = String(cfg.url || '').trim();
    const anonKey = String(cfg.anonKey || '').trim();
    if (!url || !anonKey || !window.supabase?.createClient) {
      return false;
    }
    supabaseClient = window.supabase.createClient(url, anonKey);
    isSupabaseEnabled = true;
    if (el.btnResetDemo) {
      el.btnResetDemo.classList.add('hidden');
    }
    return true;
  }

  function loadLocalReports() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          state.reports = parsed;
          return;
        }
      }
    } catch (err) {
      console.warn('Gagal membaca localStorage:', err);
    }
    state.reports = JSON.parse(JSON.stringify(window.INITIAL_REPORTS || []));
    saveReports();
  }

  function saveReports() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.reports));
    } catch (err) {
      console.warn('Gagal menyimpan ke localStorage:', err);
    }
  }

  function upsertReportInState(report) {
    const idx = state.reports.findIndex((r) => r.id === report.id);
    if (idx >= 0) {
      state.reports[idx] = report;
    } else {
      state.reports.unshift(report);
    }
  }

  function subscribeRealtime() {
    if (!supabaseClient) return;
    if (realtimeChannel) {
      supabaseClient.removeChannel(realtimeChannel);
    }

    realtimeChannel = supabaseClient
      .channel('ktm-reports-live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'ktm_reports' },
        (payload) => {
          if (payload.eventType === 'INSERT' && payload.new) {
            upsertReportInState(mapRowToReport(payload.new));
            renderReports();
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            upsertReportInState(mapRowToReport(payload.new));
            renderReports();
          } else if (payload.eventType === 'DELETE' && payload.old) {
            state.reports = state.reports.filter((r) => r.id !== payload.old.id);
            renderReports();
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setModeIndicator('realtime');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setModeIndicator('error');
        }
      });
  }

  async function loadReports() {
    if (!initSupabaseClient()) {
      setModeIndicator('local');
      loadLocalReports();
      return;
    }

    setModeIndicator('connecting');
    try {
      const { data, error } = await supabaseClient
        .from('ktm_reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      state.reports = (data || []).map(mapRowToReport);
      setModeIndicator('realtime');
      subscribeRealtime();
    } catch (err) {
      console.error('Gagal memuat data dari Supabase:', err);
      isSupabaseEnabled = false;
      if (el.btnResetDemo) {
        el.btnResetDemo.classList.remove('hidden');
      }
      setModeIndicator('error');
      loadLocalReports();
      showToast('Gagal terhubung ke Supabase. Beralih ke penyimpanan lokal sementara.', 'warning');
    }
  }

  async function createReportInStore(newReport) {
    if (isSupabaseEnabled && supabaseClient) {
      const { data, error } = await supabaseClient
        .from('ktm_reports')
        .insert(mapReportToRow(newReport))
        .select()
        .single();
      if (error) throw error;
      const saved = mapRowToReport(data);
      upsertReportInState(saved);
      return saved;
    }
    upsertReportInState(newReport);
    saveReports();
    return newReport;
  }

  async function updateReportInStore(updatedReport) {
    if (isSupabaseEnabled && supabaseClient) {
      const row = mapReportToRow(updatedReport);
      delete row.id;
      delete row.created_at;
      const { data, error } = await supabaseClient
        .from('ktm_reports')
        .update(row)
        .eq('id', updatedReport.id)
        .select()
        .single();
      if (error) throw error;
      const saved = mapRowToReport(data);
      upsertReportInState(saved);
      return saved;
    }
    upsertReportInState(updatedReport);
    saveReports();
    return updatedReport;
  }

  async function deleteReportInStore(reportId) {
    if (isSupabaseEnabled && supabaseClient) {
      const { error } = await supabaseClient
        .from('ktm_reports')
        .delete()
        .eq('id', reportId);
      if (error) throw error;
      state.reports = state.reports.filter((r) => r.id !== reportId);
      return;
    }
    state.reports = state.reports.filter((r) => r.id !== reportId);
    saveReports();
  }

  function generateReportId() {
    const suffix = Date.now().toString().slice(-4);
    const rand = Math.floor(10 + Math.random() * 90);
    return `KTM-${suffix}${rand}`;
  }

  function populateSelectOptions() {
    const faculties = window.TELU_FACULTIES || {};
    const locations = window.TELU_LOCATIONS || [];

    Object.entries(faculties).forEach(([code, info]) => {
      const opt1 = new Option(info.name, code);
      const opt2 = new Option(info.name, code);
      el.facultyFilter.add(opt1);
      el.inputFaculty.add(opt2);
    });

    locations.forEach((loc) => {
      if (loc !== 'Lainnya (Tulis Manual)') {
        el.locationFilter.add(new Option(loc, loc));
      }
      el.inputLocation.add(new Option(loc, loc));
    });
  }

  function updateProdiDropdown(facultyCode, selectedProdi) {
    el.inputProdi.innerHTML = '';
    const faculty = (window.TELU_FACULTIES || {})[facultyCode];
    if (!faculty) {
      el.inputProdi.add(new Option('-- Pilih Fakultas Terlebih Dahulu --', ''));
      return;
    }
    el.inputProdi.add(new Option('-- Pilih Program Studi --', ''));
    faculty.prodi.forEach((p) => {
      el.inputProdi.add(new Option(p, p));
    });
    if (selectedProdi) {
      el.inputProdi.value = selectedProdi;
    }
  }

  // Pencocokan antara laporan 'lost' dan 'found' berdasarkan NIM atau Nama Mahasiswa
  function findCounterpartMatches(report) {
    if (!report || report.type === 'returned') return [];
    const targetType = report.type === 'lost' ? 'found' : 'lost';
    const normNim = String(report.nim || '').trim();
    const normName = String(report.studentName || '').trim().toLowerCase();

    return state.reports.filter((other) => {
      if (other.id === report.id || other.type !== targetType) return false;
      const otherNim = String(other.nim || '').trim();
      const otherName = String(other.studentName || '').trim().toLowerCase();
      if (normNim && otherNim && normNim === otherNim) return true;
      if (normName && otherName && normName === otherName) return true;
      return false;
    });
  }

  function getAllMatchingReportIds() {
    const matchedIds = new Set();
    state.reports.forEach((r) => {
      if (findCounterpartMatches(r).length > 0) {
        matchedIds.add(r.id);
      }
    });
    return matchedIds;
  }

  function updateStatsAndMatches() {
    const total = state.reports.length;
    const lost = state.reports.filter((r) => r.type === 'lost').length;
    const found = state.reports.filter((r) => r.type === 'found').length;
    const returned = state.reports.filter((r) => r.type === 'returned').length;

    el.statTotal.textContent = total;
    el.statLost.textContent = lost;
    el.statFound.textContent = found;
    el.statReturned.textContent = returned;

    const matchedIds = getAllMatchingReportIds();
    const lostMatched = state.reports.filter(
      (r) => r.type === 'lost' && matchedIds.has(r.id)
    );

    if (lostMatched.length > 0) {
      const sampleNames = lostMatched
        .slice(0, 2)
        .map((r) => `${r.studentName} (${r.nim})`)
        .join(', ');
      el.matchBannerDesc.textContent = `Ada ${lostMatched.length} KTM berstatus Hilang yang cocok dengan laporan Penemuan: ${sampleNames}.`;
      el.matchBanner.classList.remove('hidden');
    } else {
      el.matchBanner.classList.add('hidden');
      state.showMatchesOnly = false;
    }
  }

  function getFilteredReports() {
    const q = state.searchQuery.trim().toLowerCase();
    const matchedIds = state.showMatchesOnly ? getAllMatchingReportIds() : null;

    const list = state.reports.filter((r) => {
      if (state.showMatchesOnly && !matchedIds.has(r.id)) return false;
      if (state.statusFilter !== 'all' && r.type !== state.statusFilter) return false;
      if (state.facultyFilter !== 'all' && r.faculty !== state.facultyFilter) return false;
      if (state.locationFilter !== 'all' && r.location !== state.locationFilter) return false;

      if (q) {
        const facultyName = (window.TELU_FACULTIES[r.faculty]?.name || '').toLowerCase();
        const haystack = [
          r.id,
          r.studentName,
          r.nim,
          r.faculty,
          facultyName,
          r.prodi,
          r.location,
          r.dropoff,
          r.notes,
          r.reporterName
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sortBy === 'oldest') {
        return new Date(a.createdAt) - new Date(b.createdAt);
      }
      if (state.sortBy === 'name') {
        return a.studentName.localeCompare(b.studentName, 'id');
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return list;
  }

  function renderReports() {
    updateStatsAndMatches();
    const filtered = getFilteredReports();
    const matchedIds = getAllMatchingReportIds();

    el.reportsGrid.innerHTML = '';

    const suffix = state.showMatchesOnly ? ' (khusus laporan yang memiliki kecocokan)' : '';
    el.resultCountText.textContent = `Menampilkan ${filtered.length} dari ${state.reports.length} laporan${suffix}`;

    if (filtered.length === 0) {
      el.emptyState.classList.remove('hidden');
      return;
    }
    el.emptyState.classList.add('hidden');

    filtered.forEach((report) => {
      const statusInfo = STATUS_META[report.type] || STATUS_META.lost;
      const facultyName = window.TELU_FACULTIES[report.faculty]?.name || report.faculty;
      const hasMatch = matchedIds.has(report.id);

      const card = document.createElement('article');
      card.className = `report-card${hasMatch ? ' has-match' : ''}`;
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Detail laporan KTM ${report.studentName}`);

      card.innerHTML = `
        <div class="card-top">
          <div class="badge-group">
            <span class="status-badge ${statusInfo.badgeClass}">${escapeHtml(statusInfo.label)}</span>
            ${hasMatch ? '<span class="match-pill">⚡ Cocok</span>' : ''}
          </div>
          <span class="report-code">${escapeHtml(report.id)}</span>
        </div>

        <div class="card-identity">
          <div class="ktm-mini-avatar" aria-hidden="true">${escapeHtml(getInitials(report.studentName))}</div>
          <div>
            <h3 class="card-student-name">${escapeHtml(report.studentName)}</h3>
            <div class="card-nim">NIM: ${escapeHtml(report.nim)}</div>
          </div>
        </div>

        <div class="card-meta">
          <div class="meta-row">
            <span class="meta-icon" aria-hidden="true">🎓</span>
            <span>${escapeHtml(report.prodi)} • ${escapeHtml(facultyName)}</span>
          </div>
          <div class="meta-row">
            <span class="meta-icon" aria-hidden="true">📍</span>
            <span>${escapeHtml(report.location)}</span>
          </div>
          ${
            report.dropoff
              ? `<div class="meta-row"><span class="meta-icon" aria-hidden="true">📌</span><span>${escapeHtml(report.dropoff)}</span></div>`
              : ''
          }
        </div>

        <p class="card-notes">${escapeHtml(report.notes || 'Tidak ada catatan tambahan.')}</p>

        <div class="card-footer">
          <span class="card-date">Tanggal: ${escapeHtml(formatDateId(report.date))}</span>
          <span class="btn btn-ghost btn-sm">Lihat Detail →</span>
        </div>
      `;

      card.addEventListener('click', () => openDetailModal(report.id));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openDetailModal(report.id);
        }
      });

      el.reportsGrid.appendChild(card);
    });
  }

  function buildWhatsAppLink(contact, report) {
    const digits = String(contact || '').replace(/\D/g, '');
    if (digits.length < 9) return null;
    let intl = digits;
    if (digits.startsWith('0')) {
      intl = '62' + digits.slice(1);
    } else if (!digits.startsWith('62')) {
      intl = '62' + digits;
    }
    const text = encodeURIComponent(
      `Halo, saya menghubungi terkait laporan KTM Telkom University atas nama ${report.studentName} (NIM: ${report.nim}, Kode: ${report.id}) di Tel-U KTM Care.`
    );
    return `https://wa.me/${intl}?text=${text}`;
  }

  function openDetailModal(reportId) {
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) return;

    const statusInfo = STATUS_META[report.type] || STATUS_META.lost;
    const facultyName = window.TELU_FACULTIES[report.faculty]?.name || report.faculty;
    const matches = findCounterpartMatches(report);
    const waUrl = buildWhatsAppLink(report.contact, report);

    el.detailBadges.innerHTML = `
      <span class="status-badge ${statusInfo.badgeClass}">${escapeHtml(statusInfo.label)}</span>
      <span class="report-code" style="align-self:center;">${escapeHtml(report.id)}</span>
    `;
    el.detailModalTitle.textContent = report.studentName;

    const matchHtml =
      matches.length > 0
        ? `
        <div class="detail-match-box">
          <strong>⚡ Ditemukan ${matches.length} Laporan Terkait (${report.type === 'lost' ? 'Penemuan' : 'Kehilangan'}):</strong>
          <div style="margin-top:6px; display:flex; flex-direction:column; gap:6px;">
            ${matches
              .map(
                (m) => `
              <div class="detail-match-row">
                <span><strong>${escapeHtml(m.id)}</strong> — ${escapeHtml(m.location)} (${escapeHtml(m.dropoff || m.contact)})</span>
                <button type="button" class="btn btn-sm btn-warning" data-jump-report="${escapeHtml(m.id)}">Buka Laporan Ini</button>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `
        : '';

    const historyHtml = (report.history || [])
      .map(
        (h) => `
      <li style="font-size:0.84rem; color:var(--text-muted);">
        <strong>${escapeHtml(formatDateTimeId(h.time))}</strong> — ${escapeHtml(h.label)}
      </li>
    `
      )
      .join('');

    let primaryActionHtml = '';
    if (report.type === 'lost') {
      primaryActionHtml = `
        <button type="button" class="btn btn-emerald" id="btnDetailMarkFound">
          Saya Menemukan KTM Ini
        </button>
        <button type="button" class="btn btn-blue" id="btnDetailMarkReturned">
          Tandai Sudah Ketemu / Dikembalikan
        </button>
      `;
    } else if (report.type === 'found') {
      primaryActionHtml = `
        <button type="button" class="btn btn-blue" id="btnDetailClaim">
          Ini KTM Saya (Ajukan Klaim)
        </button>
      `;
    }

    el.detailModalBody.innerHTML = `
      <div class="ktm-preview-card">
        <div class="ktm-card-header">
          <span class="ktm-univ">TELKOM UNIVERSITY</span>
          <span class="ktm-label">KARTU TANDA MAHASISWA</span>
        </div>
        <div class="ktm-card-body">
          <div class="ktm-photo-placeholder" aria-hidden="true">${escapeHtml(getInitials(report.studentName))}</div>
          <div class="ktm-info">
            <h3>${escapeHtml(report.studentName)}</h3>
            <p><strong>NIM:</strong> ${escapeHtml(report.nim)}</p>
            <p>${escapeHtml(report.prodi)}</p>
            <p style="opacity:0.85; font-size:0.8rem;">${escapeHtml(facultyName)}</p>
          </div>
        </div>
      </div>

      ${matchHtml}

      <div class="detail-grid">
        <div class="detail-item">
          <label>${report.type === 'lost' ? 'Lokasi Terakhir Terlihat' : 'Lokasi Ditemukan'}</label>
          <span>${escapeHtml(report.location)}</span>
        </div>
        <div class="detail-item">
          <label>Tanggal Kejadian / Temuan</label>
          <span>${escapeHtml(formatDateId(report.date))}</span>
        </div>
        <div class="detail-item">
          <label>Titik Penitipan / Status Kartu</label>
          <span>${escapeHtml(report.dropoff || '-')}</span>
        </div>
        <div class="detail-item">
          <label>Pelapor &amp; Kontak</label>
          <span>${escapeHtml(report.reporterName)} • ${escapeHtml(report.contact)}</span>
        </div>
      </div>

      <div class="detail-notes-box">
        <strong>Kronologi &amp; Ciri Tambahan</strong>
        <p>${escapeHtml(report.notes || 'Tidak ada keterangan tambahan.')}</p>
      </div>

      ${
        historyHtml
          ? `
        <div class="detail-notes-box">
          <strong>Riwayat Status</strong>
          <ul style="margin:6px 0 0; padding-left:18px; display:flex; flex-direction:column; gap:4px;">
            ${historyHtml}
          </ul>
        </div>
      `
          : ''
      }

      <div class="detail-actions">
        <div class="detail-actions-left">
          ${
            waUrl
              ? `<a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Hubungi via WhatsApp</a>`
              : `<button type="button" class="btn btn-outline btn-sm" id="btnCopyContact">Salin Kontak</button>`
          }
          <button type="button" class="btn btn-danger-ghost btn-sm" id="btnDeleteReport">Hapus Laporan</button>
        </div>
        <div class="detail-actions-right">
          ${primaryActionHtml}
        </div>
      </div>
    `;

    el.detailModalBody.querySelectorAll('[data-jump-report]').forEach((btn) => {
      btn.addEventListener('click', () => openDetailModal(btn.getAttribute('data-jump-report')));
    });

    const copyBtn = document.getElementById('btnCopyContact');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(report.contact).then(
          () => showToast(`Kontak "${report.contact}" disalin ke clipboard.`),
          () => showToast(`Kontak pelapor: ${report.contact}`)
        );
      });
    }

    const delBtn = document.getElementById('btnDeleteReport');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (!window.confirm(`Hapus laporan ${report.id} atas nama ${report.studentName}?`)) {
          return;
        }
        delBtn.disabled = true;
        try {
          await deleteReportInStore(report.id);
          closeModal('detailModal');
          renderReports();
          showToast(`Laporan ${report.id} berhasil dihapus.`);
        } catch (err) {
          console.error('Gagal menghapus laporan:', err);
          showToast('Gagal menghapus laporan dari server. Coba lagi.', 'error');
          delBtn.disabled = false;
        }
      });
    }

    const markFoundBtn = document.getElementById('btnDetailMarkFound');
    if (markFoundBtn) {
      markFoundBtn.addEventListener('click', () => openActionModal(report.id, 'mark_found'));
    }

    const claimBtn = document.getElementById('btnDetailClaim');
    if (claimBtn) {
      claimBtn.addEventListener('click', () => openActionModal(report.id, 'claim_return'));
    }

    const markReturnedBtn = document.getElementById('btnDetailMarkReturned');
    if (markReturnedBtn) {
      markReturnedBtn.addEventListener('click', () => openActionModal(report.id, 'owner_found'));
    }

    openModal('detailModal');
  }

  function openActionModal(reportId, actionType) {
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) return;

    el.actionForm.reset();
    el.actionReportId.value = reportId;
    el.actionType.value = actionType;

    if (actionType === 'mark_found') {
      el.actionModalTitle.textContent = 'Laporkan Penemuan KTM';
      el.actionModalSubtitle.textContent = `Anda menemukan KTM milik ${report.studentName} (${report.nim}).`;
      el.actionActorLabel.innerHTML = 'Nama Penemu <span class="req">*</span>';
      el.actionContactGroup.classList.remove('hidden');
      el.actionContact.required = true;
      el.actionVerifyGroup.classList.add('hidden');
      el.actionVerifyNim.required = false;
      el.actionNoteLabel.textContent = 'Lokasi Penemuan / Titik Penitipan KTM';
      el.actionLocationNote.placeholder = 'Contoh: Ditemukan di Kantin TULT, dititipkan di Security Lobby TULT Lt. 1';
      el.actionSubmitBtn.textContent = 'Ubah Status Jadi Ditemukan';
    } else if (actionType === 'claim_return') {
      el.actionModalTitle.textContent = 'Verifikasi Klaim Pemilik KTM';
      el.actionModalSubtitle.textContent = `Konfirmasi bahwa KTM ${report.studentName} benar milik Anda.`;
      el.actionActorLabel.innerHTML = 'Nama Penerima KTM <span class="req">*</span>';
      el.actionActorName.value = report.studentName;
      el.actionContactGroup.classList.remove('hidden');
      el.actionContact.required = true;
      el.actionVerifyGroup.classList.remove('hidden');
      el.actionVerifyNim.required = true;
      el.actionNoteLabel.textContent = 'Catatan Pengambilan (Opsional)';
      el.actionLocationNote.placeholder = 'Contoh: Sudah diambil di Pos Security Open Library';
      el.actionSubmitBtn.textContent = 'Verifikasi & Tandai Dikembalikan';
    } else {
      el.actionModalTitle.textContent = 'Tandai KTM Sudah Dikembalikan';
      el.actionModalSubtitle.textContent = `Tutup laporan kehilangan ${report.studentName} (${report.nim}).`;
      el.actionActorLabel.innerHTML = 'Nama Konfirmator <span class="req">*</span>';
      el.actionActorName.value = report.studentName;
      el.actionContactGroup.classList.add('hidden');
      el.actionContact.required = false;
      el.actionVerifyGroup.classList.remove('hidden');
      el.actionVerifyNim.required = true;
      el.actionNoteLabel.textContent = 'Keterangan Penemuan';
      el.actionLocationNote.placeholder = 'Contoh: Sudah ditemukan kembali di tas / diambil di SSC';
      el.actionSubmitBtn.textContent = 'Selesaikan Laporan';
    }

    openModal('actionModal');
  }

  async function handleActionSubmit(e) {
    e.preventDefault();
    const reportId = el.actionReportId.value;
    const actionType = el.actionType.value;
    const report = state.reports.find((r) => r.id === reportId);
    if (!report) return;

    const actor = el.actionActorName.value.trim();
    const contact = el.actionContact.value.trim();
    const note = el.actionLocationNote.value.trim();
    const nowIso = new Date().toISOString();

    const updatedReport = {
      ...report,
      history: Array.isArray(report.history) ? [...report.history] : []
    };

    let successMessage = '';

    if (actionType === 'claim_return' || actionType === 'owner_found') {
      const expectedLast4 = String(report.nim).slice(-4);
      const enteredLast4 = el.actionVerifyNim.value.trim();
      if (enteredLast4 !== expectedLast4) {
        showToast('4 digit terakhir NIM tidak cocok. Pastikan Anda pemilik sah KTM ini.', 'error');
        return;
      }
      updatedReport.type = 'returned';
      updatedReport.dropoff = note || `Sudah diterima oleh ${actor}`;
      updatedReport.history.push({
        time: nowIso,
        label: `Status diubah menjadi Dikembalikan (oleh ${actor}${note ? `: ${note}` : ''})`
      });
      successMessage = `KTM ${report.studentName} berhasil ditandai sudah dikembalikan!`;
    } else if (actionType === 'mark_found') {
      updatedReport.type = 'found';
      updatedReport.reporterName = actor;
      updatedReport.contact = contact;
      updatedReport.dropoff = note || `Ditemukan oleh ${actor} (Hubungi: ${contact})`;
      updatedReport.history.push({
        time: nowIso,
        label: `KTM dilaporkan ditemukan oleh ${actor}${note ? ` — ${note}` : ''}`
      });
      successMessage = `Terima kasih! Status KTM ${report.studentName} diperbarui menjadi Ditemukan.`;
    }

    const originalLabel = el.actionSubmitBtn.textContent;
    el.actionSubmitBtn.disabled = true;
    el.actionSubmitBtn.textContent = 'Menyimpan...';

    try {
      await updateReportInStore(updatedReport);
      closeModal('actionModal');
      closeModal('detailModal');
      renderReports();
      showToast(successMessage);
    } catch (err) {
      console.error('Gagal memperbarui status laporan:', err);
      showToast('Gagal memperbarui status laporan ke server. Coba lagi.', 'error');
    } finally {
      el.actionSubmitBtn.disabled = false;
      el.actionSubmitBtn.textContent = originalLabel;
    }
  }

  function syncReportFormType(type) {
    if (type === 'found') {
      el.reportModalTitle.textContent = 'Laporkan Penemuan KTM';
      el.reportModalSubtitle.textContent = 'Bantu kembalikan KTM yang Anda temukan di area Universitas Telkom.';
      el.labelLocation.innerHTML = 'Lokasi KTM Ditemukan <span class="req">*</span>';
      el.labelDate.innerHTML = 'Tanggal Ditemukan <span class="req">*</span>';
      el.inputDropoff.placeholder = 'Contoh: Dititipkan di Pos Security TULT Lt. 1 / Masih saya bawa';
    } else {
      el.reportModalTitle.textContent = 'Laporkan Kehilangan KTM';
      el.reportModalSubtitle.textContent = 'Daftarkan kehilangan KTM Anda agar penemu atau security dapat menghubungi Anda.';
      el.labelLocation.innerHTML = 'Lokasi Terakhir Terlihat <span class="req">*</span>';
      el.labelDate.innerHTML = 'Tanggal Kejadian <span class="req">*</span>';
      el.inputDropoff.placeholder = 'Contoh: Belum ditemukan (opsional)';
    }
  }

  function openReportModal(defaultType = 'lost') {
    el.reportForm.reset();
    updateProdiDropdown('', '');
    el.customLocationGroup.classList.add('hidden');
    el.inputCustomLocation.required = false;

    const radio = el.reportForm.querySelector(`input[name="reportType"][value="${defaultType}"]`);
    if (radio) radio.checked = true;
    syncReportFormType(defaultType);

    // Default tanggal hari ini
    const today = new Date().toISOString().slice(0, 10);
    el.inputDate.value = today;

    openModal('reportModal');
  }

  async function handleReportSubmit(e) {
    e.preventDefault();
    const type = el.reportForm.querySelector('input[name="reportType"]:checked')?.value || 'lost';
    const selectedLoc = el.inputLocation.value;
    const finalLocation =
      selectedLoc === 'Lainnya (Tulis Manual)' ? el.inputCustomLocation.value.trim() : selectedLoc;

    if (!finalLocation) {
      showToast('Mohon lengkapi detail lokasi kejadian.', 'error');
      return;
    }

    const nowIso = new Date().toISOString();
    const newReport = {
      id: generateReportId(),
      type,
      studentName: el.inputStudentName.value.trim(),
      nim: el.inputNim.value.trim(),
      faculty: el.inputFaculty.value,
      prodi: el.inputProdi.value,
      location: finalLocation,
      date: el.inputDate.value,
      dropoff:
        el.inputDropoff.value.trim() ||
        (type === 'lost' ? 'Belum ditemukan' : 'Disimpan oleh penemu'),
      notes: el.inputNotes.value.trim(),
      reporterName: el.inputReporterName.value.trim(),
      contact: el.inputContact.value.trim(),
      createdAt: nowIso,
      history: [
        {
          time: nowIso,
          label:
            type === 'lost'
              ? `Laporan kehilangan didaftarkan oleh ${el.inputReporterName.value.trim()}`
              : `Laporan penemuan dibuat oleh ${el.inputReporterName.value.trim()}`
        }
      ]
    };

    const submitBtn = el.submitReportBtn;
    const originalLabel = submitBtn ? submitBtn.textContent : 'Kirim Laporan';
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Mengirim...';
    }

    try {
      const saved = await createReportInStore(newReport);
      closeModal('reportModal');
      renderReports();

      const matches = findCounterpartMatches(saved);
      if (matches.length > 0) {
        showToast(
          `Laporan ${saved.id} tersimpan! Ditemukan ${matches.length} laporan lawan yang cocok dengan NIM/Nama tersebut.`,
          'warning'
        );
        openDetailModal(saved.id);
      } else {
        showToast(`Laporan ${saved.id} berhasil dipublikasikan.`);
      }
    } catch (err) {
      console.error('Gagal menyimpan laporan:', err);
      showToast('Gagal menyimpan laporan ke server. Periksa koneksi & konfigurasi Supabase.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }
  }

  function closeMobileMenu() {
    if (!el.navbarMenu || !el.btnMobileMenu) return;
    el.navbarMenu.classList.remove('is-open');
    el.btnMobileMenu.setAttribute('aria-expanded', 'false');
    el.btnMobileMenu.setAttribute('aria-label', 'Buka menu navigasi');
  }

  function toggleMobileMenu() {
    if (!el.navbarMenu || !el.btnMobileMenu) return;
    const isOpen = el.navbarMenu.classList.toggle('is-open');
    el.btnMobileMenu.setAttribute('aria-expanded', String(isOpen));
    el.btnMobileMenu.setAttribute('aria-label', isOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi');
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    closeMobileMenu();
    if (!document.querySelector('.modal-backdrop:not(.hidden)')) {
      lastFocusedElement = document.activeElement;
    }
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    const focusTarget = modal.querySelector('.modal-close, input:not([type="hidden"]), button');
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.classList.add('hidden');
    const anyOpen = document.querySelector('.modal-backdrop:not(.hidden)');
    if (!anyOpen) {
      document.body.style.overflow = '';
      if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus({ preventScroll: true });
        lastFocusedElement = null;
      }
    }
  }

  function showToast(message, variant = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast${variant === 'warning' ? ' toast-warning' : variant === 'error' ? ' toast-error' : ''}`;
    toast.textContent = message;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4500);
  }

  function resetAllFilters() {
    state.searchQuery = '';
    state.statusFilter = 'all';
    state.facultyFilter = 'all';
    state.locationFilter = 'all';
    state.sortBy = 'newest';
    state.showMatchesOnly = false;

    el.searchInput.value = '';
    el.clearSearchBtn.classList.add('hidden');
    el.facultyFilter.value = 'all';
    el.locationFilter.value = 'all';
    el.sortFilter.value = 'newest';

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      const active = btn.dataset.status === 'all';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    renderReports();
  }

  function bindEvents() {
    // Search
    el.searchInput.addEventListener('input', () => {
      state.searchQuery = el.searchInput.value;
      el.clearSearchBtn.classList.toggle('hidden', !state.searchQuery);
      renderReports();
    });

    el.heroSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      state.searchQuery = el.searchInput.value;
      renderReports();
      el.reportsGrid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    el.clearSearchBtn.addEventListener('click', () => {
      state.searchQuery = '';
      el.searchInput.value = '';
      el.clearSearchBtn.classList.add('hidden');
      renderReports();
    });

    // Status tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.statusFilter = btn.dataset.status;
        state.showMatchesOnly = false;
        document.querySelectorAll('.tab-btn').forEach((b) => {
          const isMe = b === btn;
          b.classList.toggle('active', isMe);
          b.setAttribute('aria-selected', String(isMe));
        });
        renderReports();
      });
    });

    // Selects
    el.facultyFilter.addEventListener('change', () => {
      state.facultyFilter = el.facultyFilter.value;
      renderReports();
    });

    el.locationFilter.addEventListener('change', () => {
      state.locationFilter = el.locationFilter.value;
      renderReports();
    });

    el.sortFilter.addEventListener('change', () => {
      state.sortBy = el.sortFilter.value;
      renderReports();
    });

    // Quick buttons
    document.getElementById('btnOpenLostModal').addEventListener('click', () => openReportModal('lost'));
    document.getElementById('btnOpenFoundModal').addEventListener('click', () => openReportModal('found'));
    document.getElementById('quickReportLost').addEventListener('click', () => openReportModal('lost'));
    document.getElementById('quickReportFound').addEventListener('click', () => openReportModal('found'));
    document.getElementById('btnEmptyReportLost').addEventListener('click', () => openReportModal('lost'));

    document.getElementById('quickFilterFound').addEventListener('click', () => {
      state.statusFilter = 'found';
      state.showMatchesOnly = false;
      document.querySelectorAll('.tab-btn').forEach((b) => {
        const isFound = b.dataset.status === 'found';
        b.classList.toggle('active', isFound);
        b.setAttribute('aria-selected', String(isFound));
      });
      renderReports();
      document.querySelector('.directory-section').scrollIntoView({ behavior: 'smooth' });
    });

    el.btnViewMatches.addEventListener('click', () => {
      state.showMatchesOnly = !state.showMatchesOnly;
      el.btnViewMatches.textContent = state.showMatchesOnly ? 'Tampilkan Semua' : 'Lihat Kecocokan';
      renderReports();
      document.querySelector('.directory-section').scrollIntoView({ behavior: 'smooth' });
    });

    document.getElementById('btnClearAllFilters').addEventListener('click', resetAllFilters);

    // Report Form interactions
    el.reportForm.querySelectorAll('input[name="reportType"]').forEach((radio) => {
      radio.addEventListener('change', (e) => syncReportFormType(e.target.value));
    });

    el.inputFaculty.addEventListener('change', () => {
      updateProdiDropdown(el.inputFaculty.value, '');
    });

    el.inputLocation.addEventListener('change', () => {
      const isCustom = el.inputLocation.value === 'Lainnya (Tulis Manual)';
      el.customLocationGroup.classList.toggle('hidden', !isCustom);
      el.inputCustomLocation.required = isCustom;
    });

    el.reportForm.addEventListener('submit', handleReportSubmit);
    el.actionForm.addEventListener('submit', handleActionSubmit);

    // Export & Reset Demo
    document.getElementById('btnExportJson').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state.reports, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `telu-ktm-reports-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Data laporan KTM berhasil diekspor ke JSON.');
    });

    document.getElementById('btnResetDemo').addEventListener('click', () => {
      if (window.confirm('Kembalikan daftar laporan ke data contoh awal? Laporan yang Anda tambahkan akan dihapus.')) {
        state.reports = JSON.parse(JSON.stringify(window.INITIAL_REPORTS || []));
        saveReports();
        resetAllFilters();
        showToast('Data demo berhasil dipulihkan.');
      }
    });

    // Mobile navigation menu
    if (el.btnMobileMenu && el.navbarMenu) {
      el.btnMobileMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMobileMenu();
      });

      el.navbarMenu.querySelectorAll('.nav-link').forEach((link) => {
        link.addEventListener('click', closeMobileMenu);
      });

      document.addEventListener('click', (e) => {
        if (el.navbarMenu.classList.contains('is-open') && !e.target.closest('.navbar')) {
          closeMobileMenu();
        }
      });

      window.addEventListener('resize', () => {
        if (window.innerWidth > 860 && el.navbarMenu.classList.contains('is-open')) {
          closeMobileMenu();
        }
      });
    }

    // Modal close buttons & backdrop
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close-modal')));
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeMobileMenu();
        ['actionModal', 'detailModal', 'reportModal'].forEach((id) => {
          const modal = document.getElementById(id);
          if (modal && !modal.classList.contains('hidden')) {
            closeModal(id);
          }
        });
      }
    });
  }

  // Initialize
  async function init() {
    populateSelectOptions();
    bindEvents();
    await loadReports();
    renderReports();
  }

  init();
})();
