const PARTNER_LOGO_BASE = `${import.meta.env.BASE_URL}partners/`;

/** The RM100 deposit line, then the "GX Bank x Uni Enrol" co-brand logos — under Ready To Apply in the counsellor menu and
 * in the Ready To Apply pop-up. */
export function ApplyPartnerBanner() {
  return (
    <div className="ask-counsellor-menu__partner">
      <p className="ask-counsellor-menu__partner-text">Apply with Uni Enrol. Get RM100 deposit</p>
      <div className="ask-counsellor-menu__partner-logos">
        <img src={`${PARTNER_LOGO_BASE}gxbank-logo.png`} alt="GXBank" />
        <span className="ask-counsellor-menu__partner-x" aria-hidden="true">
          ×
        </span>
        <img src={`${PARTNER_LOGO_BASE}unienrol-logo.png`} alt="Uni Enrol" />
      </div>
    </div>
  );
}
