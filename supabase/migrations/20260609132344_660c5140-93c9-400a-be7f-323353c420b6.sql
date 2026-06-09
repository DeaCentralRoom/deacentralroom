CREATE POLICY "auth read guest docs" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'guest-documents');
CREATE POLICY "auth insert guest docs" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'guest-documents');
CREATE POLICY "auth update guest docs" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'guest-documents');
CREATE POLICY "auth delete guest docs" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'guest-documents');