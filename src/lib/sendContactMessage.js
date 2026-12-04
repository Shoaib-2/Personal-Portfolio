export async function sendContactMessage(draft, signal) {
  const name = draft.name.trim();
  const email = draft.email.trim();
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'error',
    signal,
    body: JSON.stringify({
      service_id: 'service_j5j655n',
      template_id: 'template_l02rs33',
      user_id: 'F6owl-_Bq6z_7_Fjl',
      template_params: {
        form_name: name,
        from_email: email,
        to_name: 'Mohammed Shoaib',
        to_email: 'shoaibkkhn50665@gmail.com',
        message: `From: ${name} <${email}>\n\n${draft.message}`,
      },
    }),
  });

  if (response.status === 200) {
    const receipt = (await response.text()).trim();
    if (receipt === 'OK' || receipt === '"OK"') return 'sent';
  }
  if (response.status >= 400 && response.status < 500) return 'rejected';
  // An unexpected receipt or server failure leaves delivery uncertain. Retrying is the visitor's decision.
  return 'unconfirmed';
}
