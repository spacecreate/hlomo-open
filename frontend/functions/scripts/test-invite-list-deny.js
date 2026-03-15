async function main() {
  const url = 'http://127.0.0.1:8080/v1/projects/hlomo-8ba54/databases/(default)/documents/community_invites';
  const res = await fetch(url);
  const text = await res.text();

  console.log('HTTP_STATUS', res.status);
  console.log(text.slice(0, 240));

  if (res.status !== 403) {
    throw new Error(`Expected 403 for invite list denial, got ${res.status}`);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
