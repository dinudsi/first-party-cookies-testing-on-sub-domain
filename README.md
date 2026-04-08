# Cookie cross-page test harness

Demo Video:

https://github.com/user-attachments/assets/7df76503-8f6a-4577-a9c4-76c962bd6ed1



This repo now exposes two HTTPS pages:

- `https://checkout.support`
- `https://retailer.checkout.support`

Each page records the current browser/app twice when you press `Record Visit On This Page`:

- a host-only cookie for the current host only
- a shared cookie with `Domain=checkout.support`

That distinction matters:

- the other page should **not** be able to read a host-only cookie from its counterpart
- the other page **may** be able to read the shared `Domain=checkout.support` cookie if the browser/app allows same-site subdomain cookie sharing

## Demo Video

<video src="https://github.com/user-attachments/assets/demo-video.mp4" controls width="800">
  Your browser does not support the video tag.
</video>

## Local run

1. Start the static file servers:

```bash
npm run start-both
```

2. In another terminal, start Caddy with the provided TLS cert and host routing:

```bash
caddy run --config CaddyFile
```

3. Point both names at the machine running Caddy.

For local-only testing on the same computer, add hosts entries:

```text
127.0.0.1 checkout.support
127.0.0.1 retailer.checkout.support
```

For mobile-device testing, point those names in DNS to a reachable machine on your network or tunnel them through a public endpoint that preserves the hostnames and HTTPS.

## Test procedure per browser/app

1. Open `https://checkout.support`.
2. Press `Record Visit On This Page`.
3. Open `https://retailer.checkout.support`.
4. Press `Record Visit On This Page`.
5. Return to the first page and press `Refresh Report`.
6. Capture the `Summary JSON`.
7. Repeat starting from the other page as well if you want symmetry checks.

## How to interpret the report

- `This page can read the other page's host-only cookie`: expected `No`
- `Shared site cookie contains an entry from the other page`: this is the key result for your matrix

If the second result is `No` after both pages were visited and recorded in the same browser/app session, that browser/app is blocking or partitioning the parent-domain cookie in a way that prevents the cross-page read you care about.

## Suggested result columns

Track these columns for each browser/app combination:

- OS
- Browser or in-app browser
- Version
- Default settings / assumed prompt choices
- checkout.support sees shared cookie entry from retailer page
- retailer.checkout.support sees shared cookie entry from checkout page
- other host-only cookie visible
- notes
