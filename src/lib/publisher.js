import { API_BASE_URL } from "../lib/apiConfig";

function getPublishImageUrl(playerId) {
  return `${API_BASE_URL}/api/prospects/image/${playerId}`;
}

export async function publishPlayerCard(
  player,
  {
    totalProspects = "226,000+",
    countries = "108",
  } = {},
) {
  const card = document.querySelector(
    ".selected-player-stage .prospect-card"
  );

  if (!card) {
    console.error("No selected player card found to publish.");
    return;
  }

  const playerName = player?.name || "prospect-card";
  const playerId = player?.eliteId || player?.id || null;

  const cleanName = String(playerName)
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  const publishedAt = new Date();
  const publishedDate = publishedAt.toLocaleDateString("en-CA");

  const publishedDateDisplay = publishedAt.toLocaleDateString("en-CA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const publishedTimeDisplay = publishedAt.toLocaleTimeString("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

  const reportId = playerId
    ? `DH-${publishedDate.replaceAll("-", "")}-${playerId}`
    : `DH-${publishedDate.replaceAll("-", "")}`;

  const eliteProfileUrl =
    player?.eliteUrl ||
    player?.links?.eliteprospectsUrl ||
    (player?.eliteprospectsUrlPath
      ? `https://www.eliteprospects.com${player.eliteprospectsUrlPath}`
      : null) ||
    (playerId && cleanName
      ? `https://www.eliteprospects.com/player/${playerId}/${cleanName}`
      : null);

  const qrTargetUrl =
    eliteProfileUrl ||
    (playerId && cleanName
      ? `https://www.eliteprospects.com/player/${playerId}/${cleanName}`
      : "https://www.eliteprospects.com");

  const totalText =
    typeof totalProspects === "number"
      ? totalProspects.toLocaleString()
      : totalProspects;

  const momentStats = card.dataset.momentStats;
  const preservedPhoto = card.querySelector(".hockey-card-photo img")?.dataset.preservedPhoto;
  const isVerified = !momentStats && Boolean(player?.enriched || player?.imageUrl);

  const sourceText =
    momentStats === "finalized" ? "Player/guardian final season totals" : momentStats ? "Community-preserved season totals" : player?.source === "elite_prospects" || eliteProfileUrl
      ? "Elite Prospects Data"
      : "Local Data";

  let publishFooter = null;
  let photoCredit = null;
  let playerImage = null;
  let originalImageSrc = null;

  // Preserve the original dashboard card styling.
  const originalCardStyle = card.getAttribute("style");

  try {
    const { toPng } = await import("html-to-image");
    const QRCode = await import("qrcode");

    const qrDataUrl = await QRCode.toDataURL(qrTargetUrl, {
      width: 180,
      margin: 1,
    });

    card.classList.add("publishing-card");

    // Add player photo attribution.
    photoCredit = document.createElement("small");
    photoCredit.className = "publish-photo-credit";
    photoCredit.textContent = preservedPhoto ? "Photo preserved by " + preservedPhoto : player?.imageUrl
      ? "Elite Prospects player photo"
      : "Player photo unavailable";

    const photoBlock = card.querySelector(".hockey-card-photo");

    if (photoBlock) {
      photoBlock.appendChild(photoCredit);
    }

    // Build the publishing footer.
    publishFooter = document.createElement("div");
    publishFooter.className = "prospector-publish-footer";

    publishFooter.innerHTML = `
      <div class="publish-footer-grid">
        <div>
          <span>Published</span>
          <strong>${publishedDateDisplay}</strong>
          <small>${publishedTimeDisplay}</small>
          <small class="publish-report-id">Report ${reportId}</small>
        </div>

        <div>
          <span>Database Snapshot</span>
          <strong>${totalText} Players</strong>
          <small>${countries} Countries</small>
        </div>

        <div>
          <span>Intel Quality</span>
          <strong>${momentStats ? "Preserved Intel" : isVerified ? "Verified Intel" : "Basic File"}</strong>
          <small>${sourceText}</small>
        </div>

        <div class="publish-qr-block">
          <img src="${qrDataUrl}" alt="Live profile QR code" />
          <small>Scan for live player profile</small>
        </div>
      </div>

      <div class="prospector-brand-pill">
        <strong>THEPROSPECTOR</strong>
        <span>Global Hockey Intelligence Platform</span>
      </div>
    `;

    card.appendChild(publishFooter);

    // App Intelligence branding.
    const aiBadge = document.createElement("a");

    aiBadge.className = "app-intelligence-badge";
    aiBadge.href = "https://appintelligence.ca";
    aiBadge.target = "_blank";
    aiBadge.rel = "noopener noreferrer";

    aiBadge.innerHTML = `
      <span class="badge-label">Powered by</span>
      <strong>APP INTELLIGENCE.CA</strong>
    `;

    publishFooter.appendChild(aiBadge);

    // Report version and copyright.
    const versionLine = document.createElement("small");

    versionLine.className = "publish-version-line";
    versionLine.textContent =
      "Scout Report v1.0 • © 2026 App Intelligence";

    publishFooter.appendChild(versionLine);

    // Load the publishing-safe player image.
    playerImage = card.querySelector(".hockey-card-photo img");
    originalImageSrc = playerImage?.src || null;

    if (playerImage && playerId && !preservedPhoto) {
      playerImage.src = getPublishImageUrl(playerId);

      try {
        await playerImage.decode();
      } catch {
        console.warn("Publishing player image could not be decoded.");
      }
    }

    // Establish the final publishing width BEFORE measuring height.
    const exportWidth = 720;

    Object.assign(card.style, {
      width: `${exportWidth}px`,
      minWidth: `${exportWidth}px`,
      maxWidth: `${exportWidth}px`,
      height: "auto",
      maxHeight: "none",
      boxSizing: "border-box",
      overflow: "visible",
      flexShrink: "0",
    });

    // Wait for fonts to finish loading.
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    // Wait for images, including the QR code.
    await Promise.all(
      Array.from(card.querySelectorAll("img")).map((image) =>
        image.decode().catch(() => {})
      )
    );

    // Allow the browser to complete the publishing layout.
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });

    // Measure the complete card, including its outer frame.
    const rect = card.getBoundingClientRect();
    const computed = window.getComputedStyle(card);

    const borderTop =
      parseFloat(computed.borderTopWidth) || 0;

    const borderBottom =
      parseFloat(computed.borderBottomWidth) || 0;

    const borderHeight = borderTop + borderBottom;

    // scrollHeight alone excludes CSS borders.
    // Round up to prevent fractional pixel clipping.
    const exportHeight = Math.ceil(
      Math.max(
        rect.height,
        card.offsetHeight,
        card.scrollHeight + borderHeight
      )
    );

    // Export the complete card at double resolution.
    const dataUrl = await toPng(card, {
      cacheBust: true,
      pixelRatio: 2,
      width: exportWidth,
      height: exportHeight,

      style: {
        width: `${exportWidth}px`,
        minWidth: `${exportWidth}px`,
        maxWidth: `${exportWidth}px`,
        height: `${exportHeight}px`,
        maxHeight: "none",
        boxSizing: "border-box",
        overflow: "visible",
        flexShrink: "0",
      },

      filter: (node) => {
        if (
          node instanceof HTMLImageElement &&
          !node.complete
        ) {
          return false;
        }

        const classList = node.classList;

        if (!classList) return true;

        return !(
          classList.contains("publish-button") ||
          classList.contains("intel-button") ||
          classList.contains("story-button") ||
          classList.contains("scout-intel-panel") ||
          classList.contains("podcast-brief-panel")
        );
      },
    });

    // Download the finished scouting report.
    const link = document.createElement("a");

    link.download =
      `${cleanName}-Scout-Report-${publishedDate}-${reportId}.png`;

    link.href = dataUrl;
    link.click();

  } catch (error) {
    console.error("Unable to publish player card:", error);

  } finally {
    // Restore the original player image.
    if (playerImage && originalImageSrc) {
      playerImage.src = originalImageSrc;
    }

    // Remove publishing-only elements.
    if (photoCredit) {
      photoCredit.remove();
    }

    if (publishFooter) {
      publishFooter.remove();
    }

    card.classList.remove("publishing-card");

    // Restore the original dashboard card styling.
    if (originalCardStyle === null) {
      card.removeAttribute("style");
    } else {
      card.setAttribute("style", originalCardStyle);
    }
  }
}