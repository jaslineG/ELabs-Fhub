import requests

API_KEY = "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"

url = "https://api.groq.com/openai/v1/models"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

response = requests.get(url, headers=headers)

if response.status_code == 200:
    print("✅ API Key is valid")
    print(response.json())
elif response.status_code == 401:
    print("❌ Invalid API Key")
else:
    print("⚠️ Something else happened")
    print(response.status_code, response.text)