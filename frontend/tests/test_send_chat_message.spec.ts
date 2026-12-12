import { expect, test } from "@playwright/test"

test("send chat message", async ({ page, request: apiRequest }) => {
  const email = `pw-test-${Date.now()}@example.com`
  const username = `pwuser${Date.now()}`
  const password = "password123"

  // Create a user via test-only backend endpoint and receive an access token
  const resp = await apiRequest.post(
    `http://localhost:8000/api/test/create_user`,
    {
      form: { email, username, password },
    },
  )
  expect(resp.ok()).toBeTruthy()
  const body = await resp.json()
  const token = body.access_token as string
  const roomId = body.room_id as number

  // Ensure token stored in localStorage before app loads
  await page.addInitScript((t: string) => {
    window.localStorage.setItem("token", t)
  }, token)

  // Navigate directly to the room route so websocket connection targets the
  // correct room immediately.
  await page.goto(`http://localhost:3000/rooms/${roomId}`)

  const editor = page.getByRole("textbox")
  await expect(editor).toBeVisible({ timeout: 15_000 })

  const testMessage = "Hello from Playwright " + Date.now()

  await editor.click()
  await page.keyboard.type(testMessage)

  const sendBtn = page.getByRole("button", { name: "Send message" })
  await expect(sendBtn).toBeEnabled()
  await sendBtn.click()

  // Wait for the message to appear in the chat UI. The backend sends the new
  // message over websocket which the frontend app appends to the list.
  const messageLocator = page.getByText(testMessage, { exact: true })

  await expect(messageLocator).toBeVisible({ timeout: 5000 })
})

test("reply to message", async ({ page, request: apiRequest }) => {
  const email = `pw-test-reply-${Date.now()}@example.com`
  const username = `pwreply${Date.now()}`
  const password = "password123"

  const resp = await apiRequest.post(
    `http://localhost:8000/api/test/create_user`,
    {
      form: { email, username, password },
    },
  )
  expect(resp.ok()).toBeTruthy()
  const body = await resp.json()
  const token = body.access_token as string
  const roomId = body.room_id as number

  await page.addInitScript((t: string) => {
    window.localStorage.setItem("token", t)
  }, token)

  await page.goto(`http://localhost:3000/rooms/${roomId}`)

  const editor = page.getByRole("textbox")
  await expect(editor).toBeVisible({ timeout: 15_000 })

  const parentMessage = "Parent message " + Date.now()
  await editor.click()
  await page.keyboard.type(parentMessage)
  await page.getByRole("button", { name: "Send message" }).click()
  await expect(page.getByText(parentMessage, { exact: true })).toBeVisible({
    timeout: 5000,
  })

  await page.getByRole("button", { name: "Message actions" }).last().click()
  await page.getByRole("menuitem", { name: "Reply", exact: true }).click()
  await expect(page.getByText("Replying to", { exact: false })).toBeVisible({
    timeout: 5000,
  })

  const replyMessage = "Reply message " + Date.now()
  await editor.click()
  await page.keyboard.type(replyMessage)
  await page.getByRole("button", { name: "Send message" }).click()

  await expect(page.getByText(replyMessage, { exact: true })).toBeVisible({
    timeout: 5000,
  })
})
