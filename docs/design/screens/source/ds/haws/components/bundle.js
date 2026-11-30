/* @ds-bundle: {"format":4,"namespace":"HAWS","components":[{"name":"Button"},{"name":"Badge"},{"name":"TextInput"},{"name":"Alert"},{"name":"Tabs"},{"name":"SectionCard"},{"name":"DataTable"},{"name":"PatientHeader"},{"name":"VitalTile"},{"name":"FitnessLight"},{"name":"FitnessDecision"},{"name":"Modal"}]} */
(function () {
  'use strict';
  var React = window.React;
  var h = React.createElement;
  var Frag = React.Fragment;

  function cx() {
    var out = [];
    for (var i = 0; i < arguments.length; i++) if (arguments[i]) out.push(arguments[i]);
    return out.join(' ');
  }
  function omit(obj, keys) {
    var o = {};
    for (var k in obj) if (Object.prototype.hasOwnProperty.call(obj, k) && keys.indexOf(k) < 0) o[k] = obj[k];
    return o;
  }

  /* Icon: simplified outline stand-ins drawn in the Tabler style (24 grid, stroke 1.75).
     In the app use @tabler/icons-react. */
  var PATHS = {
    'circle-check': ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M8.5 12.5l2.5 2.5l4.5-5'],
    'alert-triangle': ['M10.3 4.2l-7.6 13.2a2 2 0 0 0 1.7 3h15.2a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z', 'M12 9.5v4', 'M12 17h.01'],
    'octagon-x': ['M8.3 3h7.4l5.3 5.3v7.4L15.7 21H8.3L3 15.7V8.3z', 'M9.5 9.5l5 5', 'M14.5 9.5l-5 5'],
    'info-circle': ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M12 11v5', 'M12 8h.01'],
    'refresh': ['M19.5 11A7.5 7.5 0 0 0 5.6 7.5', 'M4.5 4v3.8h3.8', 'M4.5 13a7.5 7.5 0 0 0 13.9 3.5', 'M19.5 20v-3.8h-3.8'],
    'mountain': ['M3 20l6.5-11l3.5 6l2-3l6 8z', 'M8 11.5l1.5 1.5l1.5-1.5'],
    'arrow-down': ['M12 5v14', 'M6 13l6 6l6-6'],
    'x': ['M6 6l12 12', 'M18 6L6 18'],
    'search': ['M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 0 0 0-13z', 'M20 20l-4.8-4.8'],
    'plus': ['M12 5v14', 'M5 12h14'],
    'pencil': ['M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z', 'M13.5 6.5l4 4'],
    'archive': ['M4 5h16v4H4z', 'M5 9v10h14V9', 'M10 13h4'],
    'clock': ['M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18z', 'M12 7.5V12l3 2'],
    'signature': ['M4 17c3-1 4-6 6-6s-1 6 1 6s3-3 4-3s1 2 2 2s2-1 3-1', 'M4 20h16'],
    'chevron-right': ['M9 6l6 6l-6 6'],
    'dots': ['M5 12h.01', 'M12 12h.01', 'M19 12h.01']
  };
  function Icon(p) {
    var size = p.size || 16;
    var paths = PATHS[p.name] || [];
    return h('svg', {
      className: cx('haws-icon', p.className), width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
      stroke: 'currentColor', strokeWidth: p.stroke || 1.75, strokeLinecap: 'round', strokeLinejoin: 'round',
      'aria-hidden': p.label ? undefined : 'true', role: p.label ? 'img' : undefined, 'aria-label': p.label
    }, paths.map(function (d, i) { return h('path', { key: i, d: d }); }));
  }

  /* Button */
  function Button(p) {
    var variant = p.variant || 'default';
    var rest = omit(p, ['variant', 'size', 'leftIcon', 'children', 'className']);
    return h('button', Object.assign({ type: 'button' }, rest, {
      className: cx('haws-btn', 'haws-btn-' + variant, p.size === 'sm' && 'haws-btn-sm', p.className)
    }), p.leftIcon ? h(Icon, { name: p.leftIcon, size: 16 }) : null, p.children);
  }

  /* Badge */
  var STATUS_ICON = { fit: 'circle-check', review: 'alert-triangle', unfit: 'octagon-x' };
  function Badge(p) {
    var tone = p.tone || 'neutral';
    var icon = p.icon === false ? null : (p.icon || STATUS_ICON[tone]);
    return h('span', { className: cx('haws-badge', 'haws-badge-' + tone) }, icon ? h(Icon, { name: icon, size: 14 }) : null, p.children);
  }

  /* TextInput */
  var uid = 0;
  function TextInput(p) {
    var idRef = React.useRef(null);
    if (!idRef.current) idRef.current = 'haws-f' + (++uid);
    var id = p.id || idRef.current;
    var rest = omit(p, ['label', 'description', 'error', 'required', 'mono', 'id', 'className']);
    return h('div', { className: cx('haws-field', p.className) },
      h('label', { className: 'haws-field-label', htmlFor: id }, p.label, p.required ? h('span', { className: 'haws-field-req', 'aria-hidden': 'true' }, '*') : null),
      p.description ? h('div', { className: 'haws-field-desc', id: id + '-d' }, p.description) : null,
      h('input', Object.assign({ type: 'text' }, rest, {
        id: id, className: cx('haws-input', p.mono && 'haws-input-mono'), required: p.required,
        'aria-invalid': p.error ? 'true' : undefined,
        'aria-describedby': cx(p.description && id + '-d', p.error && id + '-e') || undefined
      })),
      p.error ? h('div', { className: 'haws-field-error', id: id + '-e' }, h(Icon, { name: 'alert-triangle', size: 14 }), p.error) : null
    );
  }

  /* Alert */
  var ALERT_ICON = { info: 'info-circle', review: 'alert-triangle', unfit: 'octagon-x', neutral: 'info-circle' };
  function Alert(p) {
    var tone = p.tone || 'info';
    return h('div', { className: cx('haws-alert', 'haws-alert-' + tone), role: tone === 'unfit' ? 'alert' : 'status' },
      h(Icon, { name: p.icon || ALERT_ICON[tone], size: 20 }),
      h('div', { className: 'haws-alert-body' },
        p.title ? h('div', { className: 'haws-alert-title' }, p.title) : null,
        p.children ? h('div', null, p.children) : null,
        p.action || null));
  }

  /* Tabs */
  function Tabs(p) {
    var st = React.useState(p.defaultValue || (p.items[0] && p.items[0].value));
    var value = p.value || st[0];
    return h('div', { className: 'haws-tabs', role: 'tablist', 'aria-label': p.label },
      p.items.map(function (it) {
        return h('button', {
          key: it.value, role: 'tab', type: 'button', className: 'haws-tab', 'aria-selected': value === it.value ? 'true' : 'false',
          tabIndex: value === it.value ? 0 : -1,
          onClick: function () { st[1](it.value); if (p.onChange) p.onChange(it.value); }
        }, it.label, it.status ? h('span', { className: 'haws-tab-dot', style: { background: 'var(--' + it.status + '-solid)' }, title: it.statusLabel, 'aria-label': it.statusLabel }) : null);
      }));
  }

  /* SectionCard: one section of the chart, owning its own loading / empty / error state. */
  function SectionCard(p) {
    var state = p.state || 'ready';
    var body;
    if (state === 'loading') {
      body = h('div', { 'aria-busy': 'true' },
        h('div', { className: 'haws-skel', style: { width: '70%' } }),
        h('div', { className: 'haws-skel', style: { width: '45%' } }),
        h('div', { className: 'haws-skel', style: { width: '60%' } }),
        p.slow ? h('div', { className: 'haws-field-desc', style: { marginTop: 'var(--spacing-sm)' } }, 'Still loading — FHIR searches can take up to 40 s.') : null);
    } else if (state === 'empty') {
      body = h('div', { className: 'haws-state' }, h('div', null, p.emptyText || 'No data.'), p.emptyAction || null);
    } else if (state === 'error') {
      body = h(Alert, { tone: 'unfit', title: p.errorTitle || 'Could not load this section', action: h('div', null, h(Button, { size: 'sm', leftIcon: 'refresh', onClick: p.onRetry }, 'Retry')) }, p.errorText || 'The FHIR server did not respond. Other sections are not affected.');
    } else {
      body = p.children;
    }
    return h('section', { className: cx('haws-card', p.className), 'aria-label': typeof p.title === 'string' ? p.title : undefined },
      h('div', { className: 'haws-card-head' },
        h('h3', { className: 'haws-card-title' }, p.title, p.refreshing ? h('span', { className: 'haws-spinner', role: 'status', 'aria-label': 'Refreshing' }) : null),
        p.actions ? h('div', { style: { display: 'flex', gap: 'var(--spacing-xs)' } }, p.actions) : null),
      h('div', { className: 'haws-card-body' }, body));
  }

  /* DataTable */
  function DataTable(p) {
    return h('div', { className: 'haws-table-wrap' },
      h('table', { className: 'haws-table' },
        p.caption ? h('caption', { style: { position: 'absolute', left: '-9999px' } }, p.caption) : null,
        h('thead', null, h('tr', null, p.columns.map(function (c) {
          return h('th', { key: c.key, scope: 'col', 'data-numeric': c.numeric ? '' : undefined, 'data-hide-sm': c.hideSm ? '' : undefined }, c.title);
        }))),
        h('tbody', null, p.rows.map(function (r, i) {
          return h('tr', {
            key: r.id || i, tabIndex: 0, 'data-archived': r.archived ? '' : undefined,
            onClick: p.onRowClick ? function () { p.onRowClick(r); } : undefined
          }, p.columns.map(function (c) {
            return h('td', { key: c.key, 'data-numeric': c.numeric ? '' : undefined, 'data-hide-sm': c.hideSm ? '' : undefined }, c.render ? c.render(r) : r[c.key]);
          }));
        }))));
  }

  /* PatientHeader */
  function PatientHeader(p) {
    var pt = p.patient;
    return h('header', { className: 'haws-ph' },
      h('div', { style: { minWidth: 0 } },
        h('h2', { className: 'haws-ph-name' }, pt.name),
        h('div', { className: 'haws-ph-meta' },
          h('span', null, pt.sex),
          h('span', { className: 'haws-num' }, pt.birthDate, ' (', pt.age, ' y)'),
          pt.rut ? h('span', null, 'RUT ', h('b', { className: 'haws-mono' }, pt.rut)) : h('span', null, 'No RUT')),
        h('div', { className: 'haws-ph-badges' },
          pt.archived ? h(Badge, { tone: 'neutral', icon: 'archive' }, 'Archived') : h(Badge, { tone: 'primary', icon: false }, 'Active'),
          pt.worksite ? h(Badge, { tone: 'neutral', icon: 'mountain' }, 'Enrolled · ', pt.worksite, ' · ', h('span', { className: 'haws-num' }, pt.altitude)) : h(Badge, { tone: 'neutral', icon: false }, 'Not enrolled'),
          p.light ? h(Badge, { tone: p.light, }, { fit: 'No contraindications found', review: 'Requires medical review', unfit: 'Contraindication found' }[p.light]) : null)),
      p.actions ? h('div', { className: 'haws-ph-actions' }, p.actions) : null,
      pt.archived ? h('div', { className: 'haws-ph-banner' }, h(Alert, { tone: 'neutral', icon: 'archive', title: 'This patient is archived' }, 'The chart is read-only. Restore the patient to make changes.')) : null);
  }

  /* VitalTile */
  function VitalTile(p) {
    var flagLabel = p.flagLabel;
    return h('div', { className: 'haws-vital', 'data-flag': p.flag || undefined },
      h('div', { className: 'haws-vital-label' }, h('span', null, p.label), p.code ? h('span', { className: 'haws-mono', style: { fontSize: '11px' } }, p.code) : null),
      p.value == null
        ? h('div', { className: 'haws-vital-empty' }, 'Not recorded')
        : h('div', { className: 'haws-vital-value' }, p.value, h('span', { className: 'haws-vital-unit' }, p.unit)),
      p.flag ? h('div', { className: 'haws-vital-flag', 'data-flag': p.flag }, h(Icon, { name: STATUS_ICON[p.flag], size: 14 }), flagLabel) : null,
      p.date ? h('div', { className: 'haws-vital-date' }, p.date) : null);
  }

  /* FitnessLight: computed decision support, never a decision. */
  var FL = {
    fit: { label: 'No contraindications found', icon: 'circle-check' },
    review: { label: 'Requires medical review', icon: 'alert-triangle' },
    unfit: { label: 'Contraindication found', icon: 'octagon-x' }
  };
  var DISCLAIMER = 'Decision support. Fitness for work is signed by a physician.';
  function FitnessLight(p) {
    var lv = FL[p.level] || FL.review;
    if (p.compact) {
      return h('div', { className: cx('haws-fl', 'haws-fl-' + p.level) },
        h('div', { className: 'haws-fl-compact' }, h(Icon, { name: lv.icon, size: 16 }), h('span', { className: 'haws-fl-label' }, lv.label)),
        h('div', { className: 'haws-fl-disclaimer' }, DISCLAIMER));
    }
    return h('section', { className: cx('haws-fl', 'haws-fl-' + p.level), 'aria-label': 'Fitness light' },
      h('div', { className: 'haws-fl-head' },
        h(Icon, { name: lv.icon, size: 24 }),
        h('div', null,
          h('div', { className: 'haws-fl-label' }, lv.label),
          p.computedAt ? h('div', { className: 'haws-fl-sub' }, 'Computed ', p.computedAt, ' from the latest data · not stored') : null)),
      p.reasons && p.reasons.length ? h('ul', { className: 'haws-fl-reasons' }, p.reasons.map(function (r, i) {
        return h('li', { key: i, className: 'haws-fl-reason', 'data-level': r.level },
          h(Icon, { name: STATUS_ICON[r.level], size: 16, label: FL[r.level].label }),
          h('div', null, h('div', null, r.text), r.source ? h('div', { className: 'haws-src' }, r.source) : null));
      })) : null,
      h('div', { className: 'haws-fl-disclaimer' }, h(Icon, { name: 'info-circle', size: 14 }), DISCLAIMER));
  }

  /* FitnessDecision: the physician's signed record. */
  var FD = {
    'fit': { label: 'Fit', tone: 'fit' },
    'fit-with-restrictions': { label: 'Fit with restrictions', tone: 'review' },
    'temporarily-unfit': { label: 'Temporarily unfit', tone: 'unfit' },
    'permanently-unfit': { label: 'Permanently unfit', tone: 'unfit' }
  };
  function FitnessDecision(p) {
    var d = FD[p.decision] || FD.fit;
    return h('article', { className: 'haws-fd', 'aria-label': 'Fitness decision' },
      h('div', { className: 'haws-fd-kicker' }, 'Physician decision'),
      h('div', { className: 'haws-fd-label' }, h('span', { className: 'haws-fd-mark', style: { background: 'var(--' + d.tone + '-solid)' } }), d.label),
      p.validUntil ? h('div', { className: 'haws-muted', style: { fontSize: '12px', alignSelf: 'center' } }, 'Valid until ', p.validUntil) : h('span'),
      p.notes ? h('div', { className: 'haws-fd-notes' }, p.notes) : null,
      h('div', { className: 'haws-fd-sign' },
        h('span', { style: { display: 'inline-flex', gap: '4px', alignItems: 'center' } }, h(Icon, { name: 'signature', size: 14 }), 'Signed by ', h('b', { style: { color: 'var(--text)', fontWeight: 500 } }, p.signedBy)),
        h('span', null, p.signedAt),
        p.reportId ? h('span', { className: 'haws-mono', style: { fontSize: '12px' } }, p.reportId) : null));
  }

  /* Modal (static frame for previews; in the app use Mantine Modal). */
  function Modal(p) {
    return h('div', { className: 'haws-overlay' },
      h('div', { className: 'haws-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.title },
        h('div', { className: 'haws-modal-head' },
          h('h2', { className: 'haws-modal-title' }, p.title),
          h('button', { className: 'haws-close', type: 'button', 'aria-label': 'Close', onClick: p.onClose }, h(Icon, { name: 'x', size: 18 }))),
        h('div', { className: 'haws-modal-body' }, p.children),
        p.footer ? h('div', { className: 'haws-modal-foot' }, p.footer) : null));
  }

  window.HAWS = Object.assign(window.HAWS || {}, {
    Button: Button, Badge: Badge, TextInput: TextInput, Alert: Alert, Tabs: Tabs, SectionCard: SectionCard,
    DataTable: DataTable, PatientHeader: PatientHeader, VitalTile: VitalTile, FitnessLight: FitnessLight,
    FitnessDecision: FitnessDecision, Modal: Modal, Icon: Icon, DISCLAIMER: DISCLAIMER
  });
})();
