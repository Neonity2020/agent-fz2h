import Link from 'next/link';

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const isCn = lang === 'cn';

  return (
    <div className="flex flex-col justify-center text-center flex-1">
      <h1 className="text-2xl font-bold mb-4">
        {isCn ? '你好，世界' : 'Hello World'}
      </h1>
      <p>
        {isCn ? (
          <>
            您可以打开{' '}
            <Link href="/docs" className="font-medium underline">
              /docs
            </Link>{' '}
            来查看文档。
          </>
        ) : (
          <>
            You can open{' '}
            <Link href="/docs" className="font-medium underline">
              /docs
            </Link>{' '}
            and see the documentation.
          </>
        )}
      </p>
    </div>
  );
}
