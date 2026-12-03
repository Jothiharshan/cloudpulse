const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand
} = require('@aws-sdk/lib-dynamodb');
const { randomUUID } = require('crypto');

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = process.env.TABLE_NAME;

const response = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS'
  },
  body: JSON.stringify(body)
});

exports.handler = async (event) => {
  const method = event.requestContext?.http?.method || event.httpMethod;
  const path = event.requestContext?.http?.path || event.rawPath || '';

  if (method === 'OPTIONS') return response(204, {});
  if (path === '/health') {
    return response(200, { status: 'healthy', service: 'CloudPulse', version: '1.0.0' });
  }

  try {
    if (method === 'GET') {
      const result = await client.send(new ScanCommand({ TableName: tableName }));
      const incidents = (result.Items || []).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return response(200, incidents);
    }

    if (method === 'POST') {
      const body = JSON.parse(event.body || '{}');
      if (typeof body.title !== 'string' || !body.title.trim() ||
          typeof body.description !== 'string' || !body.description.trim()) {
        return response(400, { message: 'Title and description are required.' });
      }
      const now = new Date().toISOString();
      const incident = {
        id: randomUUID(),
        title: body.title.trim().slice(0, 100),
        description: body.description.trim().slice(0, 500),
        severity: ['low', 'medium', 'high', 'critical'].includes(body.severity) ? body.severity : 'medium',
        status: 'open',
        owner: typeof body.owner === 'string' ? body.owner.trim().slice(0, 60) || 'Unassigned' : 'Unassigned',
        service: typeof body.service === 'string' ? body.service.trim().slice(0, 60) || 'General' : 'General',
        impact: typeof body.impact === 'string'
          ? body.impact.trim().slice(0, 500) || body.description.trim().slice(0, 500)
          : body.description.trim().slice(0, 500),
        createdAt: now,
        updatedAt: now
      };
      await client.send(new PutCommand({ TableName: tableName, Item: incident }));
      return response(201, incident);
    }

    if (method === 'PATCH') {
      const id = event.pathParameters?.id;
      const body = JSON.parse(event.body || '{}');
      const allowedStatus = ['open', 'investigating', 'resolved'];
      if (!id || !allowedStatus.includes(body.status)) {
        return response(400, { message: 'A valid incident id and status are required.' });
      }
      const now = new Date().toISOString();
      const result = await client.send(new UpdateCommand({
        TableName: tableName,
        Key: { id },
        UpdateExpression: 'SET #status = :status, updatedAt = :updatedAt',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':status': body.status, ':updatedAt': now },
        ReturnValues: 'ALL_NEW'
      }));
      return response(200, result.Attributes);
    }

    if (method === 'DELETE') {
      const id = event.pathParameters?.id;
      if (!id) return response(400, { message: 'Incident id is required.' });
      await client.send(new DeleteCommand({ TableName: tableName, Key: { id } }));
      return response(200, { message: 'Incident deleted.', id });
    }

    return response(405, { message: 'Method not allowed.' });
  } catch (error) {
    console.error(error);
    return response(500, { message: 'An unexpected error occurred.' });
  }
};
