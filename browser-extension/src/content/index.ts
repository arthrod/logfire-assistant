// Types for time range
type LogfireTimeRange =
  | { type: 'relative'; last: string }
  | { type: 'absolute'; since: string; until: string };

// Types for span context
interface SpanContext {
  traceId: string;
  spanId: string;
  spanName?: string;
  otelScopeName?: string;
}

// Types for stored project info
interface StoredProject {
  id: string;
  name: string;
  logfire_organization: string | null;
  logfire_data_region: 'us' | 'eu';
}

// Track current context to avoid duplicate messages
let _currentTraceId: string | null = null;
let _currentTimeRange: string | null = null;

// Track span context from details panel
let currentSpanContext: SpanContext | null = null;
let detailsPanelObserver: MutationObserver | null = null;

// Track selected spans (multi-select)
const selectedSpans: Map<string, SpanContext> = new Map();

// Track project availability
let currentProjectAvailable: boolean | null = null;
let storedProjects: StoredProject[] = [];

function extractTimeRangeFromURL(): LogfireTimeRange | null {
  const url = new URL(window.location.href);

  // Check for relative time range (last="6h")
  const last = url.searchParams.get('last');
  if (last) {
    // Remove surrounding quotes if present
    const cleanLast = last.replace(/^["']|["']$/g, '');
    return { type: 'relative', last: cleanLast };
  }

  // Check for absolute time range (since=...&until=...)
  const since = url.searchParams.get('since');
  const until = url.searchParams.get('until');
  if (since && until) {
    return {
      type: 'absolute',
      since: decodeURIComponent(since),
      until: decodeURIComponent(until),
    };
  }

  return null;
}

function extractTraceFromDOM(): string | null {
  // Look for trace ID in common locations
  const selectors = [
    '[data-trace-id]',
    '[data-testid*="trace"]',
    '.trace-id',
    '[class*="trace-id"]',
  ];

  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      const traceId =
        element.getAttribute('data-trace-id') || element.textContent?.match(/[a-f0-9]{32}/i)?.[0];
      if (traceId && /^[a-f0-9]{32}$/i.test(traceId)) {
        return traceId;
      }
    }
  }

  // Check for trace ID in page content (headers, titles, etc.)
  const traceRegex = /trace[_-]?id[:\s]*([a-f0-9]{32})/i;
  const bodyText = document.body.innerText;
  const match = bodyText.match(traceRegex);
  if (match) {
    return match[1];
  }

  return null;
}

function extractProjectFromURL(): {
  organization: string;
  project: string;
  region: 'us' | 'eu';
} | null {
  const url = new URL(window.location.href);
  const hostname = url.hostname;

  // Determine region from hostname
  let region: 'us' | 'eu' = 'us';
  if (hostname.includes('logfire-eu')) {
    region = 'eu';
  }

  // Extract org and project from path
  // Path format: /{organization}/{project}/...
  const pathParts = url.pathname.split('/').filter(Boolean);

  if (pathParts.length >= 2) {
    return {
      organization: pathParts[0],
      project: pathParts[1],
      region,
    };
  }

  return null;
}

async function loadStoredProjects(): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['pydra_projects'], (result) => {
      storedProjects = result.pydra_projects || [];
      resolve();
    });
  });
}

function checkProjectAvailability(): boolean {
  const urlProject = extractProjectFromURL();

  if (!urlProject) {
    // Can't determine project from URL, assume available
    return true;
  }

  // Check if any stored project matches
  const isAvailable = storedProjects.some((p) => {
    // Project name must match
    const nameMatch = p.name === urlProject.project;

    // Organization check:
    // - If stored org is set, it must match URL org
    // - If stored org is null (old projects), only check name match
    const orgMatch =
      p.logfire_organization === null || p.logfire_organization === urlProject.organization;

    return nameMatch && orgMatch;
  });

  return isAvailable;
}

function updateProjectAvailabilityUI() {
  const isAvailable = checkProjectAvailability();

  if (isAvailable === currentProjectAvailable) {
    return; // No change
  }

  currentProjectAvailable = isAvailable;

  // Toggle unavailable class on body
  if (isAvailable) {
    document.body.classList.remove('pydra-project-unavailable');
    removeWarningBanner();
  } else {
    document.body.classList.add('pydra-project-unavailable');
    showWarningBanner();
  }
}

function showWarningBanner() {
  // Remove existing banner if any
  removeWarningBanner();

  const urlProject = extractProjectFromURL();
  if (!urlProject) return;

  const banner = document.createElement('div');
  banner.id = 'pydra-warning-banner';
  banner.innerHTML = `
    <div class="pydra-warning-content">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
      <span>Project <strong>${urlProject.organization}/${urlProject.project}</strong> is not added to Assistant. Add it in Settings to use AI analysis.</span>
      <button class="pydra-warning-dismiss" title="Dismiss">×</button>
    </div>
  `;

  // Add dismiss handler
  banner.querySelector('.pydra-warning-dismiss')?.addEventListener('click', () => {
    banner.remove();
  });

  document.body.appendChild(banner);
}

function removeWarningBanner() {
  const existing = document.getElementById('pydra-warning-banner');
  if (existing) {
    existing.remove();
  }
}

function notifyContextChange() {
  const traceId = extractTraceFromDOM();
  const urlProject = extractProjectFromURL(); // Use URL extraction for reliable project detection
  const timeRange = extractTimeRangeFromURL();

  // Serialize for comparison
  const timeRangeKey = timeRange ? JSON.stringify(timeRange) : null;

  // Always send context update when project/time range changes
  chrome.runtime.sendMessage({
    type: 'TRACE_DETECTED',
    context: {
      traceId,
      organization: urlProject?.organization,
      project: urlProject?.project,
      timeRange,
      url: window.location.href,
    },
  });

  // Update tracking
  _currentTraceId = traceId;
  _currentTimeRange = timeRangeKey;
}

function createFloatingButton() {
  // Check if button already exists
  if (document.getElementById('pydra-fab')) return;

  const button = document.createElement('button');
  button.id = 'pydra-fab';
  button.innerHTML = `
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 3c5.5 0 10 3.58 10 8s-4.5 8-10 8c-1.24 0-2.43-.18-3.53-.5L3 21l1.67-4.17C3.07 15.45 2 13.34 2 11c0-4.42 4.5-8 10-8z"></path>
      <circle cx="8" cy="11" r="1" fill="currentColor" stroke="none"></circle>
      <circle cx="12" cy="11" r="1" fill="currentColor" stroke="none"></circle>
      <circle cx="16" cy="11" r="1" fill="currentColor" stroke="none"></circle>
    </svg>
  `;
  button.title = 'Open Assistant';

  button.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'OPEN_SIDEBAR' });
  });

  document.body.appendChild(button);
}

function watchNavigation() {
  let lastUrl = location.href;

  // Use MutationObserver to detect SPA changes
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      // Reset availability state when URL changes
      currentProjectAvailable = null;
      setTimeout(() => {
        notifyContextChange();
        updateProjectAvailabilityUI();
      }, 500); // Wait for DOM to update
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Also listen for popstate (back/forward navigation)
  window.addEventListener('popstate', () => {
    currentProjectAvailable = null;
    setTimeout(() => {
      notifyContextChange();
      updateProjectAvailabilityUI();
    }, 500);
  });
}

function extractValueFromJsonViewer(key: string): string | null {
  // Find all lines in the JSON viewer
  const lines = document.querySelectorAll('.w-rjv-line');

  for (const line of lines) {
    // Find the key element
    const keyElement = line.querySelector('.w-rjv-object-key');
    if (keyElement && keyElement.textContent?.replace(/["':]/g, '').trim() === key) {
      // Find the value element (usually a string value)
      const valueElement = line.querySelector('.w-rjv-type-string, .w-rjv-value');
      if (valueElement) {
        // Clean up the value (remove quotes)
        return valueElement.textContent?.replace(/^["']|["']$/g, '').trim() || null;
      }
    }
  }

  return null;
}

function extractSpanContextFromRawData(): SpanContext | null {
  const traceId = extractValueFromJsonViewer('trace_id');
  const spanId = extractValueFromJsonViewer('span_id');

  if (!traceId || !spanId) {
    return null;
  }

  const spanName = extractValueFromJsonViewer('span_name');
  const otelScopeName = extractValueFromJsonViewer('otel_scope_name');

  return {
    traceId,
    spanId,
    spanName: spanName || undefined,
    otelScopeName: otelScopeName || undefined,
  };
}

function isRawDataTabActive(): boolean {
  const tabs = document.querySelectorAll('#details-panel [role="tab"]');
  for (const tab of tabs) {
    if (tab.textContent?.includes('Raw Data') && tab.getAttribute('data-state') === 'active') {
      return true;
    }
  }
  return false;
}

function highlightRawDataTab() {
  const tabs = document.querySelectorAll('#details-panel [role="tab"]');
  for (const tab of tabs) {
    if (tab.textContent?.includes('Raw Data')) {
      // Add highlight class if not already present
      if (!tab.classList.contains('pydra-highlight')) {
        tab.classList.add('pydra-highlight');

        // Add tooltip
        const tooltip = document.createElement('div');
        tooltip.className = 'pydra-tooltip';
        tooltip.textContent = 'Click to analyze this span with AI';
        tab.appendChild(tooltip);
      }
      break;
    }
  }
}

function removeRawDataHighlight() {
  const highlightedTabs = document.querySelectorAll('.pydra-highlight');
  highlightedTabs.forEach((tab) => {
    tab.classList.remove('pydra-highlight');
    const tooltip = tab.querySelector('.pydra-tooltip');
    if (tooltip) {
      tooltip.remove();
    }
  });
}

function notifySpanContextChange(spanContext: SpanContext | null) {
  if (spanContext) {
    // Check if context actually changed
    const contextKey = `${spanContext.traceId}:${spanContext.spanId}`;
    const currentKey = currentSpanContext
      ? `${currentSpanContext.traceId}:${currentSpanContext.spanId}`
      : null;

    if (contextKey !== currentKey) {
      currentSpanContext = spanContext;
      chrome.runtime.sendMessage({
        type: 'SPAN_CONTEXT_DETECTED',
        spanContext,
      });
    }
  } else if (currentSpanContext) {
    currentSpanContext = null;
    chrome.runtime.sendMessage({
      type: 'SPAN_CONTEXT_CLEARED',
    });
  }
}

function watchDetailsPanel() {
  const detailsPanel = document.getElementById('details-panel');

  if (!detailsPanel) {
    // Panel not open, clear context if we had one
    if (currentSpanContext) {
      notifySpanContextChange(null);
    }
    removeRawDataHighlight();
    return;
  }

  // Panel is open - highlight Raw Data tab
  highlightRawDataTab();

  // Check if Raw Data is active
  if (isRawDataTabActive()) {
    // Extract span context from JSON viewer
    // Wait a bit for the JSON viewer to render
    setTimeout(() => {
      const spanContext = extractSpanContextFromRawData();
      notifySpanContextChange(spanContext);
    }, 200);
  }

  // Set up observer to watch for tab changes within the panel
  if (detailsPanelObserver) {
    detailsPanelObserver.disconnect();
  }

  detailsPanelObserver = new MutationObserver(() => {
    if (isRawDataTabActive()) {
      setTimeout(() => {
        const spanContext = extractSpanContextFromRawData();
        notifySpanContextChange(spanContext);
      }, 200);
    }
  });

  detailsPanelObserver.observe(detailsPanel, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['data-state'],
  });
}

function watchForDetailsPanel() {
  const observer = new MutationObserver(() => {
    watchDetailsPanel();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
  });

  // Initial check
  watchDetailsPanel();
}

function createSpanPydraIcon(isSelected: boolean = false): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = `pydra-span-icon${isSelected ? ' pydra-selected' : ''}`;
  updateSpanIconSvg(button, isSelected);
  button.title = isSelected ? 'Remove from selection' : 'Add to selection';
  return button;
}

function updateSpanIconSvg(button: HTMLButtonElement, isSelected: boolean) {
  if (isSelected) {
    // Checkmark icon when selected
    button.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" fill="currentColor" stroke="currentColor" stroke-width="1.5"/>
        <path d="M8 12l3 3 5-6" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  } else {
    // Smiley icon when not selected
    button.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/>
        <circle cx="8" cy="10" r="1.5" fill="currentColor"/>
        <circle cx="16" cy="10" r="1.5" fill="currentColor"/>
        <path d="M8 15c0 0 2 2 4 2s4-2 4-2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
    `;
  }
}

function simulateClick(element: HTMLElement) {
  const rect = element.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  const mouseDownEvent = new MouseEvent('mousedown', {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: centerX,
    clientY: centerY,
  });

  const mouseUpEvent = new MouseEvent('mouseup', {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: centerX,
    clientY: centerY,
  });

  const clickEvent = new MouseEvent('click', {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: centerX,
    clientY: centerY,
  });

  element.dispatchEvent(mouseDownEvent);
  element.dispatchEvent(mouseUpEvent);
  element.dispatchEvent(clickEvent);
}

async function handleSpanIconClick(
  event: Event,
  spanRow: HTMLElement,
  iconButton: HTMLButtonElement
) {
  event.stopPropagation();
  event.preventDefault();

  // 1. Simulate a real click on the span row to open details panel
  simulateClick(spanRow);

  // 2. Wait for details panel to appear (with longer timeout)
  const detailsPanel = await waitForElement('#details-panel', 3000);

  if (!detailsPanel) {
    // Try clicking again
    simulateClick(spanRow);
    await waitForElement('#details-panel', 2000);
  }

  // 3. Small delay for panel to render tabs
  await new Promise((resolve) => setTimeout(resolve, 400));

  // 4. Find and click Raw Data tab
  const rawDataTabFound = await findAndClickRawDataTab();

  if (!rawDataTabFound) {
    return;
  }

  // 5. Wait for JSON viewer to render
  await new Promise((resolve) => setTimeout(resolve, 300));

  // 6. Extract span context
  const spanContext = await extractSpanContextWithRetry();

  if (!spanContext) {
    return;
  }

  // 7. Toggle selection
  const isCurrentlySelected = selectedSpans.has(spanContext.spanId);
  const newSelectedState = !isCurrentlySelected;

  if (newSelectedState) {
    selectedSpans.set(spanContext.spanId, spanContext);
  } else {
    selectedSpans.delete(spanContext.spanId);
  }

  // 8. Update icon visual state
  iconButton.classList.toggle('pydra-selected', newSelectedState);
  updateSpanIconSvg(iconButton, newSelectedState);
  iconButton.title = newSelectedState ? 'Remove from selection' : 'Add to selection';

  // 9. Store span row's spanId for later icon updates
  spanRow.setAttribute('data-pydra-span-id', spanContext.spanId);

  // 10. Notify background script
  chrome.runtime.sendMessage({
    type: 'SPAN_CONTEXT_TOGGLED',
    spanContext,
    selected: newSelectedState,
  });

  // 11. Open the sidebar
  chrome.runtime.sendMessage({ type: 'OPEN_SIDEBAR' });
}

async function extractSpanContextWithRetry(
  maxRetries: number = 10,
  delayMs: number = 200
): Promise<SpanContext | null> {
  for (let i = 0; i < maxRetries; i++) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const spanContext = extractSpanContextFromRawData();
    if (spanContext) {
      return spanContext;
    }
  }
  return null;
}

async function findAndClickRawDataTab(maxRetries: number = 5): Promise<boolean> {
  for (let i = 0; i < maxRetries; i++) {
    const tabs = document.querySelectorAll('#details-panel [role="tab"]');
    for (const tab of tabs) {
      if (tab.textContent?.includes('Raw Data')) {
        simulateClick(tab as HTMLElement);
        // Verify it was selected
        await new Promise((resolve) => setTimeout(resolve, 100));
        if (
          tab.getAttribute('data-state') === 'active' ||
          tab.getAttribute('aria-selected') === 'true'
        ) {
          return true;
        }
        // Try regular click as fallback
        (tab as HTMLElement).click();
        return true;
      }
    }
    // Wait before retry
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

function waitForElement(selector: string, timeout: number = 5000): Promise<Element | null> {
  return new Promise((resolve) => {
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver(() => {
      const element = document.querySelector(selector);
      if (element) {
        observer.disconnect();
        resolve(element);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    setTimeout(() => {
      observer.disconnect();
      resolve(null);
    }, timeout);
  });
}

function injectSpanIcons() {
  // Find all span rows (including ones we may have enhanced before - virtual list recycles)
  const spanRows = document.querySelectorAll('[data-level].group\\/list-item');

  spanRows.forEach((row) => {
    const spanRow = row as HTMLElement;

    // Check if icon already exists in this row
    const existingIcon = spanRow.querySelector('.pydra-span-icon');

    // Count existing icons - if more than one, we have a problem
    const existingIcons = spanRow.querySelectorAll('.pydra-span-icon');
    if (existingIcons.length > 1) {
      // Remove duplicates, keep only the first one
      for (let i = 1; i < existingIcons.length; i++) {
        existingIcons[i].remove();
      }
      return;
    }

    // If icon already exists, skip this row
    if (existingIcon) {
      spanRow.classList.add('pydra-enhanced');
      return;
    }

    // Mark as enhanced
    spanRow.classList.add('pydra-enhanced');

    // Check if this row's span is already selected (by stored spanId)
    const existingSpanId = spanRow.getAttribute('data-pydra-span-id');
    const isSelected = existingSpanId ? selectedSpans.has(existingSpanId) : false;

    // Create and add the icon
    const icon = createSpanPydraIcon(isSelected);
    icon.addEventListener('click', (e) => handleSpanIconClick(e, spanRow, icon));

    // Insert the icon at the end of the row (before duration)
    const durationElement = spanRow.querySelector('[data-testid="flameLineDuration"]');
    if (durationElement?.parentElement) {
      durationElement.parentElement.insertBefore(icon, durationElement);
    } else {
      spanRow.appendChild(icon);
    }
  });

  // Also update existing icons that might have been re-rendered by virtual list
  updateExistingIcons();
}

function updateExistingIcons() {
  const enhancedRows = document.querySelectorAll('[data-level].group\\/list-item.pydra-enhanced');

  enhancedRows.forEach((row) => {
    const spanRow = row as HTMLElement;
    const spanId = spanRow.getAttribute('data-pydra-span-id');
    const icon = spanRow.querySelector('.pydra-span-icon') as HTMLButtonElement;

    if (spanId && icon) {
      const isSelected = selectedSpans.has(spanId);
      const iconIsSelected = icon.classList.contains('pydra-selected');

      if (isSelected !== iconIsSelected) {
        icon.classList.toggle('pydra-selected', isSelected);
        updateSpanIconSvg(icon, isSelected);
        icon.title = isSelected ? 'Remove from selection' : 'Add to selection';
      }
    }
  });
}

function watchSpanList() {
  // Initial injection
  injectSpanIcons();

  // Watch for changes in the virtualized list
  const observer = new MutationObserver(() => {
    injectSpanIcons();
  });

  // Observe the container that holds the span list
  const observeTarget =
    document.querySelector('[data-testid="virtuoso-scroller"]') || document.body;
  observer.observe(observeTarget, {
    childList: true,
    subtree: true,
  });

  // Also run periodically for virtualized lists that replace DOM nodes
  setInterval(injectSpanIcons, 1000);
}

function handleSpanDeselection(spanId: string) {
  // Remove from local tracking
  selectedSpans.delete(spanId);

  // Find and update the icon in the DOM
  const rows = document.querySelectorAll(`[data-pydra-span-id="${spanId}"]`);
  rows.forEach((row) => {
    const icon = row.querySelector('.pydra-span-icon') as HTMLButtonElement;
    if (icon) {
      icon.classList.remove('pydra-selected');
      updateSpanIconSvg(icon, false);
      icon.title = 'Add to selection';
    }
  });
}

function handleClearAllSelections() {
  // Clear local tracking
  selectedSpans.clear();

  // Update all icons in the DOM
  const selectedIcons = document.querySelectorAll('.pydra-span-icon.pydra-selected');
  selectedIcons.forEach((icon) => {
    icon.classList.remove('pydra-selected');
    updateSpanIconSvg(icon as HTMLButtonElement, false);
    (icon as HTMLButtonElement).title = 'Add to selection';
  });
}

async function init() {
  // Load projects from storage first
  await loadStoredProjects();

  // Check project availability
  updateProjectAvailabilityUI();

  // Listen for messages from background script (sidebar actions)
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'SPAN_SELECTION_REMOVED' && message.spanId) {
      handleSpanDeselection(message.spanId);
    } else if (message.type === 'SPAN_SELECTION_CLEARED') {
      handleClearAllSelections();
    }
  });

  // Listen for storage changes (when user adds/removes projects)
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.pydra_projects) {
      storedProjects = changes.pydra_projects.newValue || [];
      // Reset availability state to force re-check
      currentProjectAvailable = null;
      updateProjectAvailabilityUI();
    }
  });

  // Initial context extraction
  setTimeout(notifyContextChange, 1000);

  // Create floating button
  createFloatingButton();

  // Watch for navigation changes
  watchNavigation();

  // Watch for details panel (span context)
  watchForDetailsPanel();

  // Inject Pydra icons into span rows
  watchSpanList();

  // Re-extract context periodically (for dynamic content)
  setInterval(notifyContextChange, 5000);
}

// Run when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
