/**
 * MaskLight: the Python the web app's worker runs once at start.
 *
 * One Session for the open photo, and one function per call the editor makes. Documents come
 * in as JSON text and go back the same way, so Python reads them exactly as the desktop app
 * does. The tests run this same text in Pyodide under Node.
 */

export const GLUE = `
import json
from masklight.session import Session, versions

session = Session()

def open_photo(name, data):
    return json.dumps(session.open_photo(name, bytes(data.to_py())))

def open_project(data):
    return json.dumps(session.open_project(bytes(data.to_py())))

def find_faces(first_id):
    return json.dumps(session.find_faces(int(first_id)))

def preview(document):
    return session.preview(json.loads(document))

def original():
    return session.original()

def thumbnails():
    return session.thumbnails()

def export(document, fmt):
    return session.export(json.loads(document), fmt)

def save_project(document):
    return session.save_project(json.loads(document))
`;
