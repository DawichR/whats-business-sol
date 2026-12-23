# WhatsApp setup (Meta Cloud API, test number)

The free path for development and the client demo. No payment method needed.

## 0. Prerequisites (the business owner does this once)

Meta requires a **business portfolio** to create a WhatsApp app, and Meta Business Suite only opens for a Facebook account that manages a Facebook Page or a professional Instagram account. Free, and no verification needed for the test number.

1. With their personal Facebook account, create the business's **Facebook Page** (or switch the business Instagram to a professional account).
2. Go to [business.facebook.com/overview](https://business.facebook.com/overview) → **Create account** → business name (for this client: `joanseguross`), their name and a business email. Confirm the email Meta sends.
3. In the portfolio, **Settings → Users → People → Add**: add the developer's Facebook email with **full control** (admin), so the developer can create and manage the app.
4. The developer accepts the invitation, then continues with step 1 and picks that portfolio in the **Business** step of the app wizard.

## 1. Create the Meta app

1. Open the [Meta App Dashboard](https://developers.facebook.com/apps) and click **Create App**.
2. Choose the **WhatsApp** use case, add the app name and your email, and link or create a business portfolio.
3. Meta creates a test WhatsApp Business Account and a **test business phone number** automatically.

## 2. Add recipients

1. Go to **WhatsApp → API Setup**.
2. In **To**, choose **Manage phone number list** and add your number and the client's. Each one confirms with a code sent by WhatsApp.
3. The test number can message up to **5** registered recipients, for free.

## 3. Send the first message

1. In **API Setup**, keep the test number in **From** and pick your number in **To**.
2. Send the pre-approved `hello_world` template. It should arrive on your WhatsApp.
3. Copy the **Temporary access token** (valid 24 h), the **Phone number ID** and the **WhatsApp Business Account ID**.

## 4. Echo bot (optional sanity check)

Meta's [test webhook app guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/set-up-whatsapp-echo-bot) deploys a sample server that replies with the same text you send. Use it to confirm the webhook works before running our bot.

## 5. Webhook for our bot

1. Run the bot locally (`pnpm dev:bot`, see [bot.md](bot.md)) and expose it: `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`.
2. In **WhatsApp → Configuration → Webhook**:
   - **Callback URL**: `https://<your-tunnel>/webhook`
   - **Verify token**: the value of `WHATSAPP_VERIFY_TOKEN` in `.env`
3. Click **Verify and save**, then **Manage** and subscribe to the **messages** field.
4. Write "hola" to the test number from your WhatsApp. The bot replies with the menu.

One Meta app can have only one webhook endpoint at a time.

## 6. Stable token

The temporary token expires every 24 hours. For the client week create a **System user** in Meta Business Suite with the `whatsapp_business_messaging` permission and generate a permanent token.

## 7. Later: real number

To use the client's own number it must be registered in the Cloud API. A number already in the WhatsApp Business app can keep the app through **coexistence** (Business app 2.24.17 or later). See [free-options.md](free-options.md).
