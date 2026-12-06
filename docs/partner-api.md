# Partner API

## POST `/login`

Creates or retrieves a demo partner account.

Input:
```json
{"user_name":"Alex","role":"partner"}
```
Output:
```json
{"id":"partner_001","user_name":"Alex","role":"partner"}
```

## GET `/users/search`

Searches users by username.

Input (query parameters):
```json
{"user_name":"sar"}
```
Output:
```json
[{"id":"user_001","user_name":"Sarah"}]
```

## POST `/connections/invite`

Sends a connection invitation.

Input:
```json
{"partner_id":"partner_001","user_id":"user_001"}
```
Output:
```json
{"id":"connection_001","status":"pending"}
```

## GET `/connections`

Returns connected and pending users for a partner.

Input (query parameters):
```json
{"partner_id":"partner_001"}
```
Output:
```json
[
  {"id":"user_001","status":"connected","user_name":"Sarah"},
  {"id":"user_002","status":"pending","user_name":"Sophia"}
]
```

## GET `/support/feed`

Returns today's support recommendations for connected, consenting users.

Input (query parameters):
```json
{"partner_id":"partner_001"}
```
Output:
```json
[
  {"id":"support_001","support":"Offer to help with household responsibilities.","user_name":"Sarah"}
]
```
