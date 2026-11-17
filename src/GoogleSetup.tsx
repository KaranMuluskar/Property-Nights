export function GoogleSetup({callbackUrl}:{callbackUrl:string}){
  return <details className="google-setup">
    <summary>Set up Google sign-in</summary>
    <ol>
      <li>Open <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noreferrer">Google Auth Platform</a>. Set up Branding and Audience. For personal Google accounts, use External and add test users if required.</li>
      <li>In Clients, create a Web application client. Add this authorized redirect URI:
        <input aria-label="Google OAuth redirect URI" value={callbackUrl} readOnly onFocus={event=>event.currentTarget.select()}/>
      </li>
      <li>On the host, copy <code>.env.example</code> to <code>.env</code>. Set <code>GOOGLE_CLIENT_ID</code> and <code>GOOGLE_CLIENT_SECRET</code> to the new client credentials.</li>
      <li>Set <code>BASE_URL</code> to the same origin as the redirect URI. Restart Property Nights and open that address in a private window to see <strong>Continue with Google</strong>.</li>
    </ol>
  </details>;
}
