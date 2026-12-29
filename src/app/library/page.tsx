"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GooButton } from "@/features/shell/GooBox";
import { deleteFile, listFiles } from "@/shared/db";
import { downloadBlob } from "@/shared/files";
import { useAppPath } from "@/shared/appPath";
import { useKeeplySession } from "@/shared/session";
import type { SavedFile } from "@/shared/types";

export default function LibraryPage() {
  const session = useKeeplySession();
  const path = useAppPath();
  const [files, setFiles] = useState<SavedFile[]>([]);
  const [loading, setLoading] = useState(true);
  const limited = Boolean(session?.user) && session?.quota.plan !== "plus";

  async function refresh() {
    setFiles(await listFiles());
    setLoading(false);
  }

  useEffect(() => {
    refresh().catch(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Library</h1>
          <p className="muted">
            {limited
              ? "Signed in, library shows the file name, type, date, and size. Saving a file again is on Plus."
              : "Files saved in this browser."}
          </p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap">
          {limited ? (
            <p className="muted">
              AI limits stay the same on Free. <Link href={path("/settings")}>Upgrade to Plus</Link> for the full library.
            </p>
          ) : null}
          {loading ? <p className="muted">Loading saves...</p> : null}
          {!loading && files.length === 0 ? <div className="empty"><p className="muted">No files saved yet.</p></div> : null}
          {files.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>File</th>
                    {limited ? <th>Type</th> : null}
                    <th>Saved</th>
                    <th>Size</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file) => (
                    <tr key={file.id}>
                      <td><strong>{file.name}</strong></td>
                      {limited ? <td className="muted">{file.mimeType || "File"}</td> : null}
                      <td className="muted">{new Date(file.createdAt).toLocaleString()}</td>
                      <td className="muted">{Math.max(1, Math.round(file.size / 1024))} KB</td>
                      <td>
                        <div className="btn-row">
                          {limited ? null : <GooButton onClick={() => downloadBlob(file.blob, file.name)}>Save again</GooButton>}
                          <GooButton
                            dark
                            className="btn-danger"
                            onClick={async () => {
                              await deleteFile(file.id);
                              await refresh();
                            }}
                          >
                            Delete
                          </GooButton>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
