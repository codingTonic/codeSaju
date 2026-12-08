import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "개인정보 처리방침(초안) · codeSaju",
};

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-line py-7">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-3 space-y-3 leading-relaxed">{children}</div>
    </section>
  );
}

function Pending({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-sm text-muted">
      <span className="font-semibold text-fg">정하는 중</span> · {children}
    </p>
  );
}

export default function PrivacyPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-10">
        <h1 className="text-2xl font-bold tracking-tight">개인정보 처리방침 (초안)</h1>
        <p className="mt-3 rounded-2xl border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed">
          <strong>공개 전 전문가 확인 필요</strong> · 이 글은 서비스를 공개하기 전에 쓴 초안이에요. 법률
          전문가의 확인을 받은 뒤 문구가 바뀔 수 있어요.
        </p>

        <Section id="summary" title="한눈에 보기">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              카드는 이 기기(휴대폰·컴퓨터) 안에서 계산해요. 카드만 볼 때는 아무 정보도 서버로 보내지 않아요.
            </li>
            <li>영상이나 책을 만들겠다고 고르고 동의했을 때만 정보를 서버로 보내요.</li>
            <li>서버로 보낸 정보는 24시간 뒤 저절로 지워지고, 그 전에도 바로 지울 수 있어요.</li>
            <li>
              AI에는 생년월일과 태어난 시각을 보내지 않아요. 영상의 AI에는 별명과 고민 글도 보내지 않아요.
            </li>
            <li>
              영상이나 책을 만들면 이 기기에 24시간 동안 다시 보기 정보(생년월일 아님)를 저장해요. &lsquo;내
              정보 지우기&rsquo;로 바로 지울 수 있어요.
            </li>
          </ul>
        </Section>

        <Section id="collect" title="1. 어떤 정보를 받나요">
          <p>입력 화면에서 아래 정보를 받아요. 가입·이메일·전화번호는 받지 않아요.</p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>별명(실명이 아니어도 돼요)</li>
            <li>생년월일, 양력·음력, 윤달 여부</li>
            <li>태어난 시각(모르면 받지 않아요)</li>
            <li>성별</li>
            <li>고민 종류와 고민 글(적고 싶을 때만)</li>
            <li>영상·책을 만들 때: AI 전송 동의 여부와 만 18세 이상 확인</li>
          </ul>
          <p>
            연인이나 가족 등 다른 사람의 정보는 받지 않아요. 고민 글에도 다른 사람의 이름이나 연락처는 적지
            말아 주세요.
          </p>
        </Section>

        <Section id="why" title="2. 왜 쓰나요">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>생년월일·시각: 사주의 여덟 글자를 계산하는 데 써요.</li>
            <li>
              성별: 10년마다 바뀌는 큰 운의 흐름(대운)이 앞으로 흐르는지 거꾸로 흐르는지 정하는 데 써요.
            </li>
            <li>별명: 카드 그림(넣기를 고를 때)과 책에서 부르는 이름으로 써요. 영상에는 넣지 않아요.</li>
            <li>
              고민: 책의 첫 장에서 그 고민에 답하는 데 써요. 고민 종류는 영상의 한 장면에도 쓰지만, 고민 글은
              영상에 넣지 않아요.
            </li>
          </ul>
        </Section>

        <Section id="where" title="3. 정보는 어디로 가나요">
          <p>
            <strong>카드만 볼 때</strong>: 입력한 정보는 이 브라우저 탭 안에만 담겨요(세션 저장소). 주소창이나
            서버 기록에 남지 않고, 탭을 닫으면 사라져요.
          </p>
          <p>
            <strong>영상·책을 만들 때</strong>: 동의를 받은 뒤 입력 정보(별명, 생년월일·태어난 시각·성별, 고민
            종류와 고민 글)를 우리 서버로 한 번 보내요. 서버는 생년월일과 시각으로 사주를 다시 계산하고, 그
            결과를 쉬운 말로 바꿔 글을 쓰는 AI 서비스에 보내요. 생년월일과 태어난 시각은 AI에 보내지 않아요.
          </p>
          <ul className="list-disc space-y-1.5 pl-5">
            <li>영상의 AI에는 계산 결과와 고민 종류만 보내요. 별명과 고민 글은 보내지 않아요.</li>
            <li>
              책의 AI에는 계산 결과, 별명, 고민 종류와 고민 글을 보내요. 고민 글은 기본편을 쓸 때만 보내요.
            </li>
          </ul>
          <p>
            <strong>이 기기에 남는 것</strong>: 영상이나 책을 만들면 이 기기에 24시간 동안 다시 보기
            정보(생년월일 아님)를 저장해요. 풀이를 다시 찾는 번호와 열쇠(토큰), 지워지는 시각만 담고,
            생년월일·고민은 담지 않아요. 탭을 닫았다가 다시 열면 이 열쇠로 서버에서 입력을 받아 카드를 다시
            계산해요. 열쇠는 주소(URL)에 넣지 않고, 24시간이 지나거나 &lsquo;내 정보 지우기&rsquo;를 누르면
            지워져요.
          </p>
          <p>
            <strong>글꼴</strong>: 화면의 글꼴은 우리 서버에서 보내요. 다만 영상 미리보기를 띄우면 그 글꼴
            파일을 Google Fonts에서 받아 와요. 이때 접속 주소(IP)가 Google에 전해지지만, 입력한 정보는 가지
            않아요. 카드만 볼 때는 이 요청이 없어요.
          </p>
          <Pending>
            AI 서비스를 운영하는 회사의 이름, 정보가 나라 밖으로 옮겨지는지와 그에 대한 동의 방식, AI가 만든
            글이라는 표시 문구는 공개 전 전문가 확인을 받아 정해요.
          </Pending>
        </Section>

        <Section id="keep" title="4. 얼마나 두나요">
          <p>
            서버로 보낸 정보와 그것으로 만든 영상·책은 <strong>만든 때부터 24시간</strong> 동안만 두고, 그 뒤
            저절로 지워요. 고민 글과 영상 파일, 영상을 만들던 작업 기록도 함께 지워요.
          </p>
          <Pending>
            서버 데이터의 백업을 어떻게 다룰지(백업에서 빼거나, 백업 보관 기간을 24시간 약속에 맞추는 방법)는
            운영을 시작하기 전에 정하고 이곳에 적어요.
          </Pending>
        </Section>

        <Section id="delete" title="5. 바로 지우려면">
          <p>
            결과 화면 아래 <strong>&lsquo;내 정보 지우기&rsquo;</strong>를 누르면 서버에 있는 풀이·영상·책과
            작업 기록, 이 탭에 담아 둔 입력, 이 기기의 다시 보기 정보를 바로 지워요. 지운 뒤에는 되돌릴 수
            없어요.
          </p>
          <p>
            탭을 닫으면 이 탭에 담긴 입력은 사라지지만, 서버에 보낸 정보는 24시간이 지나야 지워져요. 그 전에는
            이 기기에서 &lsquo;최근 풀이 다시 보기&rsquo;로 다시 열어 지울 수 있어요.
          </p>
        </Section>

        <Section id="share" title="6. 공유할 때">
          <p>
            카드를 그림으로 저장하거나 영상을 내려받으면 그 파일은 내 기기에 저장돼요. 카드 그림에는
            생년월일과 태어난 시각, 고민 글이 들어가지 않고, 별명은 고를 때만 넣어요.
          </p>
        </Section>

        <Section id="age" title="7. 나이 제한">
          <p>
            영상과 책은 만 18세 이상만 만들 수 있어요. 동의 화면에서 확인하고, 생년월일로 한 번 더 확인해요.
          </p>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
